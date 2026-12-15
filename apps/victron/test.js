/* eslint-env node */
// Node tests for apps/victron/lib.js. Usage: node test.js lib.js
const crypto = require("crypto");
const assert = require("assert");
const lib = require(require("path").resolve(process.argv[2]));
let pass = 0;
function ok(name, fn) {
  try { fn(); pass++; } catch (e) { console.log("FAIL", name, "\n ", e.message); process.exitCode = 1; }
}
const hex = h => Uint8Array.from(Buffer.from(h, "hex"));
const close = (a, b) => a === b || (typeof a == "number" && Math.abs(a - b) < 1e-9);
function expectData(d, exp) {
  for (const k in exp) {
    if (exp[k] === undefined) assert(!(k in d), `${k} should be NA, got ${d[k]}`);
    else assert(close(d[k], exp[k]), `${k}: got ${d[k]}, expected ${exp[k]}`);
  }
}

// 1. AES-CTR against Node's implementation, random keys/nonces/lengths
ok("AES-CTR vs node crypto (500 random cases)", () => {
  for (let n = 0; n < 500; n++) {
    const key = crypto.randomBytes(16), nonce = crypto.randomInt(65536);
    const data = crypto.randomBytes(1 + crypto.randomInt(16)); // Node counts big-endian; only block 0 is comparable
    const iv = Buffer.alloc(16); iv.writeUInt16LE(nonce);
    const c = crypto.createCipheriv("aes-128-ctr", key, iv);
    const expected = Buffer.concat([c.update(data), c.final()]);
    const got = Buffer.from(lib._ctr(key.toString("hex"), nonce, Uint8Array.from(data)));
    assert.strictEqual(got.toString("hex"), expected.toString("hex"));
  }
});
ok("CTR 2-block little-endian counter (victron-ble AES vector)", () => {
  // library pads the 16 byte ciphertext with PKCS#7 (16 x 0x10) before CTR
  const data = hex("a1b2c3d4e5f60718293a4b5c6d7e8f90" + "10".repeat(16));
  const got = Buffer.from(lib._ctr("000102030405060708090a0b0c0d0e0f", 0xABCD, data)).toString("hex");
  assert.strictEqual(got, "ffdfb8e3520c96d024e3777391dd7d84c42bccdd20ac34c7fb149e3cb063a4eb");
});
ok("CTR counter carries into the next byte (nonce 0x12FF)", () => {
  const key = crypto.randomBytes(16), data = crypto.randomBytes(20);
  const ks = n => { const iv = Buffer.alloc(16); iv.writeUInt16LE(n); const e = crypto.createCipheriv("aes-128-ecb", key, null); return e.update(iv); };
  const expected = Buffer.concat([ks(0x12FF), ks(0x1300)]).subarray(0, 20).map((b, i) => b ^ data[i]);
  assert.strictEqual(Buffer.from(lib._ctr(key.toString("hex"), 0x12FF, Uint8Array.from(data))).toString("hex"), Buffer.from(expected).toString("hex"));
});
// FIPS-197 appendix C.1 known answer (CTR with all-zero... use ECB via counter = plaintext)
ok("AES-128 FIPS-197 C.1", () => {
  const key = "000102030405060708090a0b0c0d0e0f";
  // ctr with nonce 0 over zero data yields E(K, 0^16); compare with node ECB
  const e = crypto.createCipheriv("aes-128-ecb", Buffer.from(key, "hex"), null);
  const pt = Buffer.from("00112233445566778899aabbccddeeff", "hex");
  assert.strictEqual(Buffer.concat([e.update(pt), e.final()]).toString("hex").slice(0, 32), "69c4e0d86a7b0430d8cdb78070b4c55a");
  const z = Buffer.from(lib._ctr(key, 0, new Uint8Array(16))).toString("hex");
  const e2 = crypto.createCipheriv("aes-128-ecb", Buffer.from(key, "hex"), null);
  assert.strictEqual(z, Buffer.concat([e2.update(Buffer.alloc(16)), e2.final()]).toString("hex").slice(0, 32));
});

// 2. victron-ble test vectors (Unlicense), full adverts
const VEBUS_KEY = "da3f5fa2860cb1cf86ba7a6d1d16b9dd";
ok("VE.Bus vector 1 (float, grid connected)", () => {
  const r = lib.decode(hex("100380270c1252dad26f0b8eb39162074d140df410"), VEBUS_KEY);
  assert.strictEqual(r.type, "vebus"); assert.strictEqual(r.model, 0x2780);
  expectData(r.data, {state: 5, error: 0, alarm: 0, batteryVoltage: 14.45, batteryCurrent: 23.2,
    acInState: 0, acInPower: 1459, acOutPower: 1046, batteryTemp: 32, soc: undefined});
});
ok("VE.Bus vector 2 (inverting, grid lost)", () => {
  const r = lib.decode(hex("100380270ce1b2dabd34912a6ecec963899227a220"), VEBUS_KEY);
  expectData(r.data, {state: 9, error: 0, alarm: 0, batteryVoltage: 12.43, batteryCurrent: -5.9,
    acInState: 2, acInPower: 0, acOutPower: 45, batteryTemp: 30, soc: undefined});
});
ok("VE.Bus vector 3 (off)", () => {
  const r = lib.decode(hex("100380270c65b8dad9dd594c7f57d1de9e27a3e2ab"), VEBUS_KEY);
  expectData(r.data, {state: 0, error: 0, alarm: 0});
});
ok("Solar charger vector", () => {
  const r = lib.decode(hex("100242a0016207adceb37b605d7e0ee21b24df5c"), "adeccb947395801a4dd45a2eaa44bf17");
  assert.strictEqual(r.type, "solar");
  // library reports yield_today 30 Wh; we report kWh
  expectData(r.data, {state: 4, batteryVoltage: 13.88, batteryCurrent: 1.4, yieldToday: 0.03, pvPower: 19, loadCurrent: 0});
});
ok("Battery monitor vector", () => {
  const r = lib.decode(hex("100289a302b040af925d09a4d89aa0128bdef48c6298a9"), "aff4d0995b7d1e176c0c33ecb9e70dcd");
  assert.strictEqual(r.type, "battery");
  expectData(r.data, {auxMode: undefined, consumedAh: -50, batteryCurrent: 0, ttg: undefined, soc: 50, batteryVoltage: 12.53, alarm: 0,
    temperature: undefined, starterVoltage: undefined, midVoltage: undefined});
});
ok("Wrong key is reported, not decoded", () => {
  const r = lib.decode(hex("100289a302bb01af129087600b9b97bc2c32867c8238da"), "ffffffffffffffffffffffffffffffff");
  assert.strictEqual(r.error, "key"); assert(!r.data);
});
ok("Non instant-readout data ignored", () => {
  assert.strictEqual(lib.decode(hex("0102030405060708090a"), VEBUS_KEY), undefined);
});

// 3. Decrypted-payload vectors for the bit unpacker
const solar = lib.RECORDS[1][1], batt = lib.RECORDS[2][1];
ok("Solar decrypted vectors", () => {
  expectData(lib._unpack(solar, hex("0300fb09650032000901ffff31bc45ad")),
    {batteryCurrent: 10.1, batteryVoltage: 25.55, state: 3, pvPower: 265, yieldToday: 0.5, loadCurrent: undefined});
  expectData(lib._unpack(solar, hex("0300f80402000200030000fe8c9a5572")), {state: 3});
});
function battAux(h) { const d = lib._unpack(batt, hex(h)); lib._aux(d); return d; }
ok("Battery monitor aux decrypted vectors", () => {
  expectData(battAux("ffffe6040000feff010000000080fe0c"), {midVoltage: 655.34});
  expectData(battAux("ffffe6040000feff000000000080feac"), {starterVoltage: -0.02});
  // 0x7FFF starter voltage and 0xFFFF midpoint mean not available
  expectData(battAux("ffffe6040000ff7f000000000080feac"), {starterVoltage: undefined});
  expectData(battAux("ffffe6040000ffff010000000080fe0c"), {midVoltage: undefined});
  // 0xFFFF temperature (655.35 K) means not available
  expectData(battAux("ffffe6040000ffff020000000080fede"), {temperature: undefined});
});

// 4. Short (truncated) record must not invent fields
ok("Truncated VE.Bus record only yields complete fields", () => {
  const d = lib._unpack(lib.RECORDS[0x0C][1], hex("0500e80000"));
  assert.deepStrictEqual(Object.keys(d).sort(), ["batteryCurrent", "error", "state"]);
});

// 5. Other record types: victron-ble test vectors (Unlicense)
ok("AC charger vector (Blue Smart IP22)", () => {
  const r = lib.decode(hex("100030a308f926c1b5170a0d2280335bf12d5ed083"), "c129cf8f75c3fe5a1655b481e205fb7d");
  assert.strictEqual(r.type, "accharger");
  expectData(r.data, {state: 6, error: 0, batteryVoltage: 13.49, batteryCurrent: 0.4,
    batteryCurrent2: undefined, temperature: 21, acCurrent: undefined});
});
ok("DC/DC converter vector (Orion Smart)", () => {
  const r = lib.decode(hex("1000c0a304121d64ca8d442b90bbdf6a8cba"), "64ba49f1a8562e45197a8e1fe50d7658");
  assert.strictEqual(r.type, "dcdc");
  expectData(r.data, {state: 0, error: 0, inputVoltage: 13.15, outputVoltage: undefined, offReason: 0x80});
});
ok("Multi RS vector", () => {
  const r = lib.decode(hex("100043a40bf4e434af0e46c3b8eb68e08e616993f70c"), "346c410e8c824dd723c0f5b13b9eabc8");
  assert.strictEqual(r.type, "multirs");
  expectData(r.data, {state: 9, error: 0, batteryCurrent: -12.8, batteryVoltage: 51.71, acInState: 2,
    acInPower: 0, acOutPower: 722, pvPower: 0, yieldToday: 5.32});
  expectData(lib._unpack(lib.RECORDS[0x0B][1], hex("0900ff7f3294ff7fff7fffff1402")),
    {batteryCurrent: undefined, acInPower: undefined, acOutPower: undefined, pvPower: undefined});
});
ok("Smart BatteryProtect vector", () => {
  const r = lib.decode(hex("1080b0a3093523fadedea38b1af8bcbde91ca8b6dbb60e"), "fac570d66380b797a5b7543758be00e4");
  assert.strictEqual(r.type, "protect");
  expectData(r.data, {state: 249, outputState: 1, error: 0, alarm: 0, warning: 0,
    inputVoltage: 13.07, outputVoltage: 13.07, offReason: 0});
});
ok("DC energy meter vector (SmartShunt)", () => {
  const r = lib.decode(hex("100289a30d787fafde83ccec982199fd815286"), "aff4d0995b7d1e176c0c33ecb9e70dcd");
  assert.strictEqual(r.type, "dcmeter");
  expectData(r.data, {meterType: -3, auxMode: 0, batteryCurrent: 0, batteryVoltage: 12.52, starterVoltage: -0.01, alarm: 0});
  const d = lib._unpack(lib.RECORDS[0x0D][1], hex("fdffe40400008888020000ae28af8a5c")); lib._aux(d);
  expectData(d, {auxMode: 2, temperature: 76.37});
  const g = lib._unpack(lib.RECORDS[0x0D][1], hex("ffff6f0a0000000003000043698118eb")); lib._aux(g);
  expectData(g, {meterType: -1, auxMode: undefined, batteryCurrent: 0, batteryVoltage: 26.71, temperature: undefined});
});
ok("Smart Battery Sense vector (battery monitor record)", () => {
  const r = lib.decode(hex("1000a4a3025f150d8dcbff517f30eb65e76b22a04ac4e1"), "0da694539597f9cf6c613cde60d7bf05");
  assert.strictEqual(r.type, "battery");
  expectData(r.data, {batteryVoltage: 12.22, temperature: 22.5});
});
ok("Lynx Smart BMS decrypted vector", () => {
  expectData(lib._unpack(lib.RECORDS[0x0A][1], hex("0040388b0afaff951555148ccf0200ffb3eaf174d6fc7a4854b8ec008609e9ca")),
    {error: 0, ttg: 14400, batteryVoltage: 26.99, batteryCurrent: -0.6, ioStatus: 5525, alarm: 5205,
      soc: 99.5, consumedAh: -4.4, batteryTemp: undefined});
});
ok("Smart Lithium decrypted vectors", () => {
  const f = lib.RECORDS[0x05][1];
  expectData(lib._unpack(f, hex("000000060000c7e3f1f8ffffff2c35b5fab478010fd249d2ae5f6956e1f8a965")),
    {bmsFlags: 100663296, errorFlags: 0, cell1: 3.31, cell2: 3.31, cell3: 3.31, cell4: 3.31, cell5: undefined,
      cell8: undefined, batteryVoltage: 13.24, balancer: 3, batteryTemp: 13});
  expectData(lib._unpack(f, hex("00000006000047a3d1682c1a8d500acd9664f2f50b85ede868f61dc1aea1ce83")),
    {cell1: 3.31, cell2: 3.3, cell6: 3.29, cell8: 3.3, batteryVoltage: 26.4, balancer: 0, batteryTemp: 37});
});
ok("Inverter and Inverter RS field widths match the spec bit positions", () => {
  const bits = t => lib.RECORDS[t][1].reduce((n, f) => n + f[1], 0);
  assert.strictEqual(bits(0x03), 114 - 32); assert.strictEqual(bits(0x06), 128 - 32);
});

console.log(`${pass} passed${process.exitCode ? ", some FAILED" : ""}`);
