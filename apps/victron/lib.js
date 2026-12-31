/* Decoder for Victron Energy "Instant Readout" BLE advertisements
(manufacturer ID 0x02E1). Field layouts follow Victron's
"Extra manufacturer data" specification (2022-12-14). */

// AES-128 (encrypt only - CTR mode decrypts by encrypting the counter)
var SBOX, XT;
// ShiftRows as an index table (state is column-major: s[col*4+row])
var SR = new Uint8Array([0,5,10,15,4,9,14,3,8,13,2,7,12,1,6,11]);
function initSbox() {
  SBOX = new Uint8Array(256);
  XT = new Uint8Array(256);
  for (var k = 0; k < 256; k++) XT[k] = ((k << 1) ^ (k & 0x80 ? 0x1B : 0)) & 0xFF;
  var p = 1, q = 1, x;
  do {
    p = (p ^ (p << 1) ^ (p & 0x80 ? 0x1B : 0)) & 0xFF;
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xFF;
    if (q & 0x80) q ^= 0x09;
    x = q ^ (q << 1) ^ (q << 2) ^ (q << 3) ^ (q << 4);
    x = (x ^ (x >> 8)) & 0xFF;
    SBOX[p] = x ^ 0x63;
  } while (p != 1);
  SBOX[0] = 0x63;
}
function xt(a) { return ((a << 1) ^ (a & 0x80 ? 0x1B : 0)) & 0xFF; }

function expandKey(key) {
  if (!SBOX) initSbox();
  var w = new Uint8Array(176), rcon = 1, i, j, t = new Uint8Array(4);
  w.set(key);
  for (i = 16; i < 176; i += 4) {
    for (j = 0; j < 4; j++) t[j] = w[i - 4 + j];
    if (i % 16 == 0) {
      var t0 = t[0];
      t[0] = SBOX[t[1]] ^ rcon; t[1] = SBOX[t[2]]; t[2] = SBOX[t[3]]; t[3] = SBOX[t0];
      rcon = xt(rcon);
    }
    for (j = 0; j < 4; j++) w[i + j] = w[i - 16 + j] ^ t[j];
  }
  return w;
}

function encryptBlock(w, input) {
  var s = new Uint8Array(16), n = new Uint8Array(16), r, c, i, k = 16,
    a0, a1, a2, a3, x, sb = SBOX, xt = XT, sr = SR;
  for (i = 0; i < 16; i++) s[i] = input[i] ^ w[i];
  for (r = 1; r < 10; r++) {
    for (i = 0; i < 16; i++) n[i] = sb[s[sr[i]]]; // SubBytes + ShiftRows
    for (c = 0; c < 16; c += 4) { // MixColumns + AddRoundKey
      a0 = n[c]; a1 = n[c + 1]; a2 = n[c + 2]; a3 = n[c + 3]; x = a0 ^ a1 ^ a2 ^ a3;
      s[c] = a0 ^ x ^ xt[a0 ^ a1] ^ w[k++]; s[c + 1] = a1 ^ x ^ xt[a1 ^ a2] ^ w[k++];
      s[c + 2] = a2 ^ x ^ xt[a2 ^ a3] ^ w[k++]; s[c + 3] = a3 ^ x ^ xt[a3 ^ a0] ^ w[k++];
    }
  }
  for (i = 0; i < 16; i++) n[i] = sb[s[sr[i]]] ^ w[k++]; // final round
  return n;
}

// AES-CTR. Counter block starts as the 16 bit nonce (LSB first) followed by
// zeros, and is incremented little-endian for each further block.
function ctr(w, nonce, data) {
  var out = new Uint8Array(data.length), cnt = new Uint8Array(16), ks, i, j;
  cnt[0] = nonce & 0xFF; cnt[1] = nonce >> 8;
  for (i = 0; i < data.length; i += 16) {
    ks = encryptBlock(w, cnt);
    for (j = 0; j < 16 && i + j < data.length; j++) out[i + j] = data[i + j] ^ ks[j];
    for (j = 0; j < 16; j++) { cnt[j] = (cnt[j] + 1) & 0xFF; if (cnt[j]) break; }
  }
  return out;
}

/* Record layouts: [name, bits, signed, divisor, NA value, offset]
Bit offsets are implicit - fields are consecutive, LSB first, starting
straight after the 4 byte record header. A null name skips the bits. */
var RECORDS = {
  0x01: ["solar", [
    ["state", 8, 0, 1, 0xFF], ["error", 8, 0, 1, 0xFF],
    ["batteryVoltage", 16, 1, 100, 0x7FFF], ["batteryCurrent", 16, 1, 10, 0x7FFF],
    ["yieldToday", 16, 0, 100, 0xFFFF], // kWh
    ["pvPower", 16, 0, 1, 0xFFFF], ["loadCurrent", 9, 0, 10, 0x1FF]]],
  0x02: ["battery", [
    ["ttg", 16, 0, 1, 0xFFFF], // minutes
    ["batteryVoltage", 16, 1, 100, 0x7FFF], ["alarm", 16, 0, 1],
    ["aux", 16, 0, 1], ["auxMode", 2, 0, 1, 3],
    ["batteryCurrent", 22, 1, 1000, 0x3FFFFF],
    ["consumedAh", 20, 0, -10, 0xFFFFF], ["soc", 10, 0, 10, 0x3FF]]],
  0x07: ["gx", [
    ["batteryVoltage", 16, 0, 100, 0xFFFF], ["pvPower", 20, 0, 1, 0xFFFFF],
    ["soc", 7, 0, 1, 0x7F], ["batteryPower", 21, 1, 1, 0x0FFFFF],
    ["dcPower", 21, 1, 1, 0x0FFFFF]]],
  0x0C: ["vebus", [
    ["state", 8, 0, 1, 0xFF], ["error", 8, 0, 1, 0xFF],
    ["batteryCurrent", 16, 1, 10, 0x7FFF], ["batteryVoltage", 14, 0, 100, 0x3FFF],
    ["acInState", 2, 0, 1, 3], // 0=AC in 1, 1=AC in 2, 2=not connected
    ["acInPower", 19, 1, 1, 0x3FFFF], ["acOutPower", 19, 1, 1, 0x3FFFF],
    ["alarm", 2, 0, 1, 3], // 0=none, 1=warning, 2=alarm
    ["batteryTemp", 7, 0, 1, 0x7F, -40], ["soc", 7, 0, 1, 0x7F]]],
  // The record types below are untested against real hardware
  0x03: ["inverter", [
    ["state", 8, 0, 1, 0xFF], ["alarm", 16, 0, 1],
    ["batteryVoltage", 16, 1, 100, 0x7FFF], ["acApparentPower", 16, 0, 1, 0xFFFF],
    ["acVoltage", 15, 0, 100, 0x7FFF], ["acCurrent", 11, 0, 10, 0x7FF]]],
  0x04: ["dcdc", [
    ["state", 8, 0, 1, 0xFF], ["error", 8, 0, 1, 0xFF],
    ["inputVoltage", 16, 0, 100, 0xFFFF], ["outputVoltage", 16, 1, 100, 0x7FFF],
    ["offReason", 32, 0, 1]]],
  0x05: ["lithium", [
    ["bmsFlags", 32, 0, 1], ["errorFlags", 16, 0, 1],
    // 2.60 means below 2.61V, 3.86 means above 3.85V
    ["cell1", 7, 0, 100, 0x7F, 2.6], ["cell2", 7, 0, 100, 0x7F, 2.6],
    ["cell3", 7, 0, 100, 0x7F, 2.6], ["cell4", 7, 0, 100, 0x7F, 2.6],
    ["cell5", 7, 0, 100, 0x7F, 2.6], ["cell6", 7, 0, 100, 0x7F, 2.6],
    ["cell7", 7, 0, 100, 0x7F, 2.6], ["cell8", 7, 0, 100, 0x7F, 2.6],
    ["batteryVoltage", 12, 0, 100, 0xFFF],
    ["balancer", 4, 0, 1, 0xF], // 0=unknown, 1=balanced, 2=balancing, 3=imbalance
    ["batteryTemp", 7, 0, 1, 0x7F, -40]]],
  0x06: ["inverterrs", [
    ["state", 8, 0, 1, 0xFF], ["error", 8, 0, 1, 0xFF],
    ["batteryVoltage", 16, 1, 100, 0x7FFF], ["batteryCurrent", 16, 1, 10, 0x7FFF],
    ["pvPower", 16, 0, 1, 0xFFFF], ["yieldToday", 16, 0, 100, 0xFFFF],
    ["acOutPower", 16, 1, 1, 0x7FFF]]],
  0x08: ["accharger", [
    ["state", 8, 0, 1, 0xFF], ["error", 8, 0, 1, 0xFF],
    ["batteryVoltage", 13, 0, 100, 0x1FFF], ["batteryCurrent", 11, 0, 10, 0x7FF],
    ["batteryVoltage2", 13, 0, 100, 0x1FFF], ["batteryCurrent2", 11, 0, 10, 0x7FF],
    ["batteryVoltage3", 13, 0, 100, 0x1FFF], ["batteryCurrent3", 11, 0, 10, 0x7FF],
    ["temperature", 7, 0, 1, 0x7F, -40], ["acCurrent", 9, 0, 10, 0x1FF]]],
  // The spec lists these from bit 8, but real adverts start after the header
  0x09: ["protect", [
    ["state", 8, 0, 1, 0xFF],
    ["outputState", 8, 0, 1, 0xFF], // 0=shutdown, 1=on, 4=off
    ["error", 8, 0, 1, 0xFF], ["alarm", 16, 0, 1], ["warning", 16, 0, 1],
    ["inputVoltage", 16, 1, 100, 0x7FFF], ["outputVoltage", 16, 0, 100, 0xFFFF],
    ["offReason", 32, 0, 1]]],
  0x0A: ["bms", [
    ["error", 8, 0, 1], ["ttg", 16, 0, 1, 0xFFFF],
    ["batteryVoltage", 16, 1, 100, 0x7FFF], ["batteryCurrent", 16, 1, 10, 0x7FFF],
    ["ioStatus", 16, 0, 1], ["alarm", 18, 0, 1],
    ["soc", 10, 0, 10, 0x3FF], ["consumedAh", 20, 0, -10, 0xFFFFF],
    ["batteryTemp", 7, 0, 1, 0x7F, -40]]],
  0x0B: ["multirs", [
    ["state", 8, 0, 1, 0xFF], ["error", 8, 0, 1, 0xFF],
    ["batteryCurrent", 16, 1, 10, 0x7FFF], ["batteryVoltage", 14, 0, 100, 0x3FFF],
    ["acInState", 2, 0, 1, 3],
    ["acInPower", 16, 1, 1, 0x7FFF], ["acOutPower", 16, 1, 1, 0x7FFF],
    ["pvPower", 16, 0, 1, 0xFFFF], ["yieldToday", 16, 0, 100, 0xFFFF]]],
  0x0D: ["dcmeter", [
    ["meterType", 16, 1, 1], ["batteryVoltage", 16, 1, 100, 0x7FFF],
    ["alarm", 16, 0, 1], ["aux", 16, 0, 1], ["auxMode", 2, 0, 1, 3],
    ["batteryCurrent", 22, 1, 1000, 0x3FFFFF]]],
  // Orion XS isn't in the 2022 spec; layout from the victron-ble library
  0x0F: ["orionxs", [
    ["state", 8, 0, 1, 0xFF], ["error", 8, 0, 1, 0xFF],
    ["outputVoltage", 16, 0, 100, 0xFFFF], ["outputCurrent", 16, 0, 10, 0xFFFF],
    ["inputVoltage", 16, 0, 100, 0xFFFF], ["inputCurrent", 16, 0, 10, 0xFFFF],
    ["offReason", 32, 0, 1]]]
};
exports.RECORDS = RECORDS;

// VE_REG_DEVICE_STATE values
exports.STATES = {0:"Off", 1:"Low power", 2:"Fault", 3:"Bulk", 4:"Absorption",
  5:"Float", 6:"Storage", 7:"Equalise", 8:"Passthru", 9:"Inverting",
  10:"Assisting", 11:"Power supply", 244:"Sustain", 245:"Starting", 246:"Rep. absorb", 247:"Recondition", 248:"Battery safe",
  249:"Active", 252:"Ext. control"};

function unpack(fields, b) {
  var o = {}, pos = 0;
  fields.forEach(function(f) {
    var bits = f[1];
    if (pos + bits > b.length * 8) { pos += bits; return; } // record too short
    // gather the bytes spanning this field, then shift/mask (fields are <=32 bits)
    var lo = pos >> 3, hi = (pos + bits - 1) >> 3, raw = 0, i;
    for (i = hi; i >= lo; i--) raw = raw * 256 + b[i];
    raw = Math.floor(raw / (1 << (pos & 7))) % Math.pow(2, bits);
    pos += bits;
    if (f[4] !== undefined && raw == f[4]) return; // not available
    if (f[2] && raw >= Math.pow(2, bits - 1)) raw -= Math.pow(2, bits);
    o[f[0]] = (raw + (f[5] || 0) * f[3]) / f[3];
  });
  return o;
}

function auxValue(o) {
  var a = o.aux;
  delete o.aux;
  if (o.auxMode === 0 && a != 0x7FFF) o.starterVoltage = (a >= 32768 ? a - 65536 : a) / 100;
  else if (o.auxMode === 1 && a != 0xFFFF) o.midVoltage = a / 100;
  else if (o.auxMode === 2 && a != 0xFFFF) o.temperature = Math.round(a - 27315) / 100;
}

var keyCache = {};
function hexToBytes(h) {
  var b = new Uint8Array(h.length >> 1);
  for (var i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16);
  return b;
}

/* Decode the manufacturer data of a Victron advertisement (the bytes after
the 0x02E1 company ID). `key` is the 32 character hex advertisement key from
VictronConnect. Returns undefined if this isn't an Instant Readout advert,
{type,model,error:"key"} if the key doesn't match, otherwise
{type, model, nonce, data:{...}}. */
exports.decode = function(mdata, key) {
  if (!mdata || mdata.length < 9 || mdata[0] != 0x10) return;
  var rec = mdata[4], model = mdata[2] | (mdata[3] << 8),
    nonce = mdata[5] | (mdata[6] << 8), r = RECORDS[rec],
    res = {type: r ? r[0] : rec, model: model, nonce: nonce};
  if (!key || parseInt(key.substr(0, 2), 16) != mdata[7]) {
    res.error = "key";
    return res;
  }
  if (!r) return res;
  var w = keyCache[key];
  if (!w) w = keyCache[key] = expandKey(hexToBytes(key));
  var plain = ctr(w, nonce, new Uint8Array(mdata).slice(8));
  res.data = unpack(r[1], plain);
  if (rec == 0x02 || rec == 0x0D) auxValue(res.data);
  return res;
};

// Exposed for testing
exports._unpack = unpack;
exports._aux = auxValue;
exports._ctr = function(keyHex, nonce, data) {
  return ctr(expandKey(hexToBytes(keyHex)), nonce, data);
};
