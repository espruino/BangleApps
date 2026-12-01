var vit_pre, cum_cor, d, mode, cor_int, vit, BLE, dizheu, dizmin, dizdat, dizmoi, charge, heu, xmin, ymin, xmax, ymax, uniheu, unimin, glyjou, unidat, unimoi, flash, min, interval_boucle, recalage, bt_co, gps, jour, gps_listener, sec, interval_cligno, milsec, chargeur, dizminpre, dat, moi, uniminpre, an, chargeur_prec, acc, pt, z2points, zBTon, zBTof, zAPPS, zSYNC, zGPS;
var glyphes = {};

function menu() {
  vit_pre = vit;
  Bangle.on('touch', function(zone, e) { touche(e.x, e.y); });
  aff_BLE();
  aff_lanceur();
  aff_GPS();
  moins();
  plus();
  aff_vit();
  g.setColor(1,1,0);
  g.setBgColor(0,0,0);
  g.setFont("Vector",32);g.setFontAlign(-1,-1);
  g.drawString('s/J',106,53,true);
}

function initialisation() {
  cum_cor = 0;
  cor_int = 0;
  set_heu();
  recalage = true;
  clearInterval();
  interval_cligno = 0;
  interval_boucle = setInterval(horloge, ((60 - sec) * 1000) - milsec);
  chargeur = Bangle.isCharging();
  MAJ_mon();
}

function creerGlyph(txt, largeur, hauteur) {
  var glyph, polys, sx, sy, n;
  glyph = Graphics.createArrayBuffer(largeur, hauteur, 1, {msb:true});
  glyph.transparent = 0;
  glyph.setColor(1);
  polys = g.getVectorFontPolys(txt);
  bornes(polys);
  sx = largeur / (xmax - xmin);
  sy = hauteur / (ymax - ymin);
  for (n = 0; n < polys.length; n++) {
    glyph.fillPoly(transformer(polys[n], xmin, ymin, sx, sy));
  }
  return glyph;
}

function nettoyage() {
  Bangle.removeAllListeners('touch');
  Bangle.removeAllListeners('lock');
  clearWatch();
  D19.write(0);
  clearInterval();
  Bangle.setHRMPower(false, "cadran");
  Bangle.setGPSPower(false, "cadran");
  Bangle.setCompassPower(false, "cadran");
  Bangle.setBarometerPower(false, "cadran");
  Bangle.setOptions({wakeOnBTN1:true});
  Bangle.setOptions({wakeOnFaceUp:false});
  Bangle.setOptions({wakeOnTouch:false});
  Bangle.setOptions({wakeOnDoubleTap:false});
  Bangle.setOptions({wakeOnTwist:false});
  Bangle.setOptions({btnLoadTimeout: 1500});
  Bangle.setOptions({lockTimeout:5000});
  Bangle.setOptions({backlightTimeout:5000});
  acc = Bangle.accelRd(0x0F);
  if (acc == 21) {
    Bangle.accelWr(0x18, 0x0A);
  } else if (acc == 53) {
    Bangle.accelWr(0x1B, 0x00);
  }
  Bangle.setLocked(true);
}

function set_heu() {
  d = new Date();
  heu = d.getHours();
  min = d.getMinutes();
  sec = d.getSeconds();
  milsec = d.getMilliseconds();
  jour = d.getDay();
  dat = d.getDate();
  moi = d.getMonth();
  an = String(d.getFullYear()).slice(-2);
  an = parseInt(an);
}

function touche(tx, ty) {
  if (tx >= 0 && tx < 83 && ty >= 0 && ty < 52) {
    bluetooth();
  } else if (tx >= 0 && tx < 83 && ty >= 62 && ty < 114) {
    lanceur();
  } else if (tx >= 0 && tx < 83 && ty >= 124 && ty < 176) {
    GPS();
  } else if (tx >= 94 && tx < 176 && ty >= 0 && ty < 48) {
    avance();
  } else if (tx >= 94 && tx < 176 && ty >= 128 && ty < 176) {
    recule();
  }
}

function bornes(polys) {
  var n, poly, i;
  xmin = 32767;
  xmax = -32767;
  ymin = 32767;
  ymax = -32767;
  for (n = 0; n < polys.length; n++) {
    poly = polys[n];
    for (i = 0; i < poly.length; i += 2) {
      if (poly[i] < xmin) xmin = poly[i];
      if (poly[i] > xmax) xmax = poly[i];
      if (poly[i+1] < ymin) ymin = poly[i+1];
      if (poly[i+1] > ymax) ymax = poly[i+1];
    }
  }
}

function MAJ_mon() {
  mode = 'montre';
  g.setBgColor(0,0,0);
  g.clear();
  g.setColor(1,1,0);
  MAJ_heu();
  MAJ_min();
  MAJ_jou();
  MAJ_dat();
  MAJ_moi();
  MAJ_cha();
  aff_heu();
  aff_dizmin();
  aff_unimin();
  aff_jou();
  aff_dat();
  aff_moi();
  aff_cha();
  aff_ponct();
  dizminpre = dizmin;
  uniminpre = unimin;
  chargeur_prec = chargeur;
}

function transformer(poly, xmin, ymin, sx, sy) {
  var p, i;
  p = new Int16Array(poly.length);
  for (i = 0; i < poly.length; i += 2) {
    p[i]   = Math.round((poly[i]   - xmin) * sx);
    p[i+1] = Math.round((poly[i+1] - ymin) * sy);
  }
  return p;
}

function plus() {
  g.setColor(1,1,0);
  g.fillRect(94, 0, 175, 47);
  g.setColor(0,0,0);
  g.fillRect(121, 19, 148, 28);
  g.fillRect(130, 10, 139, 37);
}

function cree_caract() {
  var largeur, hauteur;
  hauteur = 53;
  largeur = 32;
  glyphes.z0 = creerGlyph("0", largeur, hauteur);
  glyphes.z1 = creerGlyph("1", largeur, hauteur);
  glyphes.z2 = creerGlyph("2", largeur, hauteur);
  glyphes.z3 = creerGlyph("3", largeur, hauteur);
  glyphes.z4 = creerGlyph("4", largeur, hauteur);
  glyphes.z5 = creerGlyph("5", largeur, hauteur);
  glyphes.z6 = creerGlyph("6", largeur, hauteur);
  glyphes.z7 = creerGlyph("7", largeur, hauteur);
  glyphes.z8 = creerGlyph("8", largeur, hauteur);
  glyphes.z9 = creerGlyph("9", largeur, hauteur);
  hauteur = 40;
  largeur = 176;
  glyphes.zDIM = creerGlyph(pt + "DIM" + pt, largeur, hauteur);
  glyphes.zLUN = creerGlyph(pt + "LUN" + pt, largeur, hauteur);
  glyphes.zMAR = creerGlyph(pt + "MAR" + pt, largeur, hauteur);
  glyphes.zMER = creerGlyph(pt + "MER" + pt, largeur, hauteur);
  glyphes.zJEU = creerGlyph(pt + "JEU" + pt, largeur, hauteur);
  glyphes.zVEN = creerGlyph(pt + "VEN" + pt, largeur, hauteur);
  glyphes.zSAM = creerGlyph(pt + "SAM" + pt, largeur, hauteur);
  z2points = creerGlyph(":", 10, 30);
  hauteur = 40;
  largeur = 70;
  zBTon = creerGlyph("BTon", largeur, hauteur);
  zBTof = creerGlyph("BTof", largeur, hauteur);
  zAPPS = creerGlyph("APPS", largeur, hauteur);
  zSYNC = creerGlyph("SYNC", largeur, hauteur);
  zGPS = creerGlyph("GPS", largeur, hauteur);
}

function variables() {
  cor_int = 0;
  cum_cor = 0;
  interval_boucle = 0;
  interval_cligno = 0;
  mode = 'montre';
  dizheu = '-';
  uniheu = '-';
  dizminpre = '-';
  uniminpre = '-';
  recalage = true;
  gps_listener = 0;
  vit_pre = 0;
  chargeur_prec = false;
  flash = false;
  gps = false;
  chargeur = false;
  BLE = 'BT off';
  pt = String.fromCharCode(183);
}

function moins() {
  g.setColor(1,1,0);
  g.fillRect(94, 128, 175, 175);
  g.setColor(0,0,0);
  g.fillRect(121, 147, 148, 156);
}

function avance() {
  vit = Math.round((vit + 0.1) * 10) / 10;
  if (vit > 9.9) {
    vit = 9.9;
  } else {
    aff_vit();
  }
}

function horloge() {
  cum_cor = cum_cor + cor_int / 1000;
  if (recalage == true) {
    recalage = false;
    cor_int = (vit * 1000) / (24 * 60);
    changeInterval(interval_boucle, 60000 - cor_int);
  }
  if (min != 59) {
    min = min + 1;
  } else {
    min = 0;
    if (heu != 23) {
      heu = heu + 1;
    } else {
      heu = 0;
      if (jour != 6) {
        jour = jour + 1;
      } else {
        jour = 0;
      }
      if (dat == 30 && (moi == 3 || moi == 5 || moi == 8 || moi == 10) || moi == 1 && (!(an % 4 === 0) && dat == 28 || an % 4 === 0 && dat == 29) || moi != 11 && dat == 31) {
        moi = moi + 1;
        dat = 1;
        MAJ_moi();
        if (mode == 'montre') {
          aff_moi();
        }
      } else if (moi == 11 && dat == 31) {
        an = an + 1;
        moi = 0;
        dat = 1;
        MAJ_moi();
        if (mode == 'montre') {
          aff_moi();
        }
      } else {
        dat = dat + 1;
      }
      MAJ_jou();
      MAJ_dat();
      if (mode == 'montre') {
        aff_jou();
        aff_dat();
      }
    }
    MAJ_heu();
    if (mode == 'montre') {
      aff_heu();
    }
    MAJ_cha();
    if (mode == 'montre') {
      aff_cha();
    }
  }
  MAJ_min();
  if (dizmin != dizminpre && mode == 'montre') {
    aff_dizmin();
  }
  dizminpre = dizmin;
  if (unimin != uniminpre && mode == 'montre') {
    aff_unimin();
  }
  uniminpre = unimin;
  chargeur = Bangle.isCharging();
  if (chargeur == true || chargeur != chargeur_prec) {
    MAJ_cha();
    if (mode == 'montre') {
      aff_cha();
    }
  }
  chargeur_prec = chargeur;
}

function aff_ponct() {
  g.setColor(1,1,0);
  g.drawImage(z2points, 84, 22);
  g.fillPoly([91,110,100,110,82,163,75,163]);
}

function recule() {
  vit = Math.round((vit - 0.1) * 10) / 10;
  if (vit < -9.9) {
    vit = -9.9;
  } else {
    aff_vit();
  }
}

function deco_BT() {
  if (BLE == 'BT off') {
    try { NRF.sleep(); } catch (e) {}
  }
}

function aff_heu() {
  g.setColor(0,0,0);
  g.fillRect(0, 0, 71, 52);
  g.setColor(1,1,0);
  g.drawImage(glyphes[dizheu],0,0);
  g.drawImage(glyphes[uniheu],40,0);
}

function aff_vit() {
  g.setColor(0,0,0);
  g.fillRect(94, 79, 175, 127);
  g.setColor(1,1,0);
  g.setBgColor(0,0,0);
  g.setFont("Vector",43);g.setFontAlign(0,-1);
  g.drawString(vit,136,83,true);
}

function aff_dizmin() {
  g.setColor(0,0,0);
  g.fillRect(104, 0, 135, 52);
  g.setColor(1,1,0);
  g.drawImage(glyphes[dizmin],104,0);
}

function aff_BLE() {
  if (mode == 'menu') {
    if (BLE == 'BT on') {
      g.setColor(0,1,0);
      g.fillRect(0, 0, 82, 51);
      g.setBgColor(0,1,0);
      g.setColor(1,1,0);
      g.drawImage(zBTon, 6, 6);
    } else if (BLE == 'BT off') {
      g.setColor(1,0,0);
      g.fillRect(0, 0, 82, 51);
      g.setBgColor(1,0,0);
      g.setColor(1,1,0);
      g.drawImage(zBTof, 6, 6);
    }
  }
}

function aff_unimin() {
  g.setColor(0,0,0);
  g.fillRect(144, 0, 175, 52);
  g.setColor(1,1,0);
  g.drawImage(glyphes[unimin],144,0);
}

function aff_jou() {
  g.setColor(0,0,0);
  g.fillRect(0, 62, 175, 101);
  g.setColor(1,1,0);
  g.drawImage(glyphes[glyjou], 0, 62);
}

function aff_dat() {
  g.setColor(0,0,0);
  g.fillRect(0, 110, 71, 162);
  g.setColor(1,1,0);
  g.drawImage(glyphes[dizdat], 0, 110);
  g.drawImage(glyphes[unidat],40, 110);
}

function bluetooth() {
  if (BLE == 'BT off') {
    coup_GPS();
    allu_BT();
  } else if (BLE == 'BT on') {
    coup_BT();
  }
}

function aff_moi() {
  g.setColor(0,0,0);
  g.fillRect(104, 110, 175, 162);
  g.setColor(1,1,0);
  g.drawImage(glyphes[dizmoi], 104, 110);
  g.drawImage(glyphes[unimoi], 144, 110);
}

function allu_BT() {
  try { NRF.wake(); } catch (e) {}
  BLE = 'BT on';
  aff_BLE();
}

function aff_cha() {
  g.setColor(0,0,0);
  g.fillRect(0, 171, 175, 175);
  if (chargeur == true) {
    g.setColor(1,0,0);
  } else {
    g.setColor(1,1,0);
  }
  g.fillRect(-2, 171, charge-1, 175);
}

function coup_BT() {
  BLE = 'BT off';
  aff_BLE();
  bt_co = NRF.getSecurityStatus().connected;
  if (bt_co == true) {
    NRF.disconnect();
  } else {
    try { NRF.sleep(); } catch (e) {}
  }
}

function aff_lanceur() {
  g.setColor(0,0,1);
  g.fillRect(0, 62, 82, 113);
  g.setBgColor(0,0,1);
  g.setColor(1,1,0);
  g.drawImage(zAPPS, 6, 68);
}

function MAJ_heu() {
  dizheu = 'z' + String(String(Math.floor(heu / 10)));
  uniheu = 'z' + String(String(heu).slice(-1));
}

function lanceur() {
  sav_vit();
  coup_BT();
  coup_GPS();
  clearInterval();
  Bangle.removeAllListeners('touch');
  Bangle.showLauncher();
}

function MAJ_min() {
  dizmin = 'z' + String(String(Math.floor(min / 10)));
  unimin = 'z' + String(String(min).slice(-1));
}

function GPS() {
  if (gps == false) {
    coup_BT();
    gps = true;
    aff_GPS();
    Bangle.setGPSPower(true, "cadran");
    gps_listener = function(fix) {
      if (fix.fix && fix.time && fix.time.getFullYear() >= 2026) {
        setTime(fix.time.getTime() / 1000);
        fix_reussi();
      }
    };
    Bangle.on('GPS', gps_listener);
  } else {
    coup_GPS();
  }
}

function MAJ_jou() {
  if (jour == 0) {
    glyjou = 'zDIM';
  } else if (jour == 1) {
    glyjou = 'zLUN';
  } else if (jour == 2) {
    glyjou = 'zMAR';
  } else if (jour == 3) {
    glyjou = 'zMER';
  } else if (jour == 4) {
    glyjou = 'zJEU';
  } else if (jour == 5) {
    glyjou = 'zVEN';
  } else if (jour == 6) {
    glyjou = 'zSAM';
  }
}

function aff_GPS() {
  if (gps == false) {
    if (interval_cligno > 0) {
      clearInterval(interval_cligno);
      interval_cligno = 0;
    }
    if (mode == 'menu') {
      g.setColor(1,0,0);
      g.fillRect(0, 124, 82, 175);
      g.setBgColor(1,0,0);
      g.setColor(1,1,0);
      g.drawImage(zSYNC, 6, 130);
    }
  } else if (gps == true) {
    interval_cligno = setInterval(cligno, 500);
  }
}

function MAJ_dat() {
  dizdat = 'z' + String(String(Math.floor(dat / 10)));
  unidat = 'z' + String(String(dat).slice(-1));
}

function MAJ_moi() {
  dizmoi = 'z' + String(String(Math.floor((moi + 1) / 10)));
  unimoi = 'z' + String(String(moi + 1).slice(-1));
}

function cligno() {
  if (flash == false) {
    flash = true;
    g.setColor(0,1,0);
    g.fillRect(0, 124, 82, 175);
    g.setBgColor(0,1,0);
    g.setColor(1,1,0);
    g.drawImage(zSYNC, 6, 130);
  } else if (flash == true) {
    flash = false;
    g.setColor(1,1,0);
    g.fillRect(0, 124, 82, 175);
    g.setBgColor(1,1,0);
    g.setColor(0,1,0);
    g.drawImage(zGPS, 4, 130);
  }
}

function MAJ_cha() {
  charge = E.getBattery();
  charge = Math.round((charge / 100) * 176);
}

function coup_GPS() {
  if (gps_listener != 0) {
    Bangle.removeListener('GPS', gps_listener);
    gps_listener = 0;
  }
  Bangle.setGPSPower(false, "cadran");
  gps = false;
  aff_GPS();
}

function fix_reussi() {
  sav_vit();
  coup_GPS();
  mode = 'montre';
  Bangle.removeAllListeners('touch');
  g.setBgColor(0,0,0);
  g.clear();
  initialisation();
}

function sav_vit() {
  if (vit != vit_pre) {
    require("Storage").write("vit", "" + vit);
    recalage = true;
    vit_pre = vit;
  }
}

g.setBgColor(1,1,0);
g.clear();
g.setColor(0,0,0);
g.setFont("Vector",30);g.setFontAlign(0,-1);
g.drawString('Cadran',90,10,true);
g.drawString('par',90,60,true);
g.drawString('Jeff Nash',90,110,true);
g.setFont("Vector",20);g.setFontAlign(0,1);
g.drawString('2026',90,170,true);
Bangle.setLCDPower(1);
nettoyage();
variables();
Bluetooth.setConsole(true);
try { NRF.setServices({}, {uart:true, hid:undefined}); } catch (e) {}
try { NRF.sleep(); } catch (e) {}
NRF.on('disconnect', deco_BT);
E.removeAllListeners('kill');
E.on('kill', function() {
  d = new Date();
  setTime((d.getTime() / 1000) + cum_cor);
});
Bangle.on('lock', function(on, reason) {
  if (!on && reason == "button") {
    Bangle.setLCDBrightness(1);
  }
});
vit = parseFloat(require("Storage").read("vit"));
if (isNaN(vit)) vit = 0;
cree_caract();
setTimeout(function() {
  setWatch(function() {
    g.setBgColor(0,0,0);
    g.clear();
    if (mode == 'montre') {
      mode = 'menu';
      menu();
    } else if (mode == 'menu') {
      mode = 'montre';
      Bangle.removeAllListeners('touch');
      chargeur = Bangle.isCharging();
      coup_BT();
      coup_GPS();
      sav_vit();
      MAJ_mon();
    }
  }, BTN1, {"repeat":true,"edge":"rising","debounce":10});
  initialisation();
}, 1000*2);
