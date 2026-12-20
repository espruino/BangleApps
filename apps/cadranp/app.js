var xmin, ymin, mode, cor_int, cum_cor, horvir, BLE, dizheu, dizmin, dizdat, moi_maj, charge, chargeur, xmax, dem, uniheu, unimin, glyjou, unidat, flash, dizmoi, vit, bt_co, gps, jou, moi, unimoi, gps_listener, ymax, vit_pre, d, interval_cligno, tempoTimer, heu, interval_boucle, min, dat, charge_prec, dizheupre, sau, chargeur_prec, joupre, uniheupre, sec, milsec, dizdatpre, dizminpre, unidatpre, uniminpre, dizmoipre, unimoipre, acc;
var glyphes = {};

function menu() {
  mode = 'menu';
  Bangle.on('touch', function(zone, e) { touche(e.x, e.y); });
  aff_BLE();
  aff_lanceur();
  aff_GPS();
  moins();
  plus();
  aff_vit();
  chargeur = Bangle.isCharging();
  MAJ_cha();
  aff_cha();
  g.setColor(1,1,0);
  g.setBgColor(0,0,0);
  g.setFont("Vector",32);
  g.setFontAlign(-1,-1);
  g.drawString('s/J',106,53,true);
}

function initialisation() {
  clearTimeout();
  chargeur = Bangle.isCharging();
  cum_cor = 0;
  g.setBgColor(0,0,0);
  g.clear();
  horvir = Date.now();
  affmon();
  cor_int2();
  sau = 60000 - cor_int;
  d = new Date();
  sec = d.getSeconds();
  milsec = d.getMilliseconds();
  dem = 60 - (sec + milsec / 1000);
  setTimeout(function() {
    interval_boucle = setInterval(horloge, sau);
    horvir = Date.now();
    if (mode == 'montre') {
      affmon();
    }
  }, dem*1000.0);
}

function creerGlyph(txt, largeur, hauteur) {
  var glyph, polys, sx, sy, n;
  glyph = Graphics.createArrayBuffer(largeur, hauteur, 1, {msb:true});
  glyph.transparent = 0;
  glyph.setColor(1);
  polys = g.getVectorFontPolys(txt);
  bornes(polys);
  if (xmax <= xmin || ymax <= ymin) return glyph;
  sx = largeur / (xmax - xmin);
  sy = hauteur / (ymax - ymin);
  for (n = 0; n < polys.length; n++) {
    glyph.fillPoly(transformer(polys[n], xmin, ymin, sx, sy));
  }
  return glyph;
}

function nettoyage() {
  g.setBgColor(0,0,0);
  g.clear();
  Bangle.removeAllListeners();
  Bangle.setOptions({backlightTimeout:5000});
  Bangle.on('lock', function(on, reason) {
    if (!on && reason == "button") {
      Bangle.setLCDBrightness(1);
    }
  });
  E.on('kill', function() {
    if (cum_cor !== 0) setTime((Date.now() + cum_cor) / 1000);
  });
  clearWatch();
  D19.write(0);
  clearTimeout();
  Bangle.setHRMPower(false, "cadran");
  Bangle.setGPSPower(false, "cadran");
  Bangle.setCompassPower(false, "cadran");
  Bangle.setBarometerPower(false, "cadran");
  Bangle.setOptions({wakeOnBTN1:true});
  Bangle.setOptions({wakeOnFaceUp:false});
  Bangle.setOptions({wakeOnTouch:false});
  Bangle.setOptions({wakeOnDoubleTap:false});
  Bangle.setOptions({wakeOnTwist:false});
  Bangle.setOptions({btnLoadTimeout: 3000});
  Bangle.setOptions({lockTimeout:5000});
  acc = Bangle.accelRd(0x0F);
  if (acc == 21) {
    Bangle.accelWr(0x18, 0x0A);
  } else if (acc == 53) {
    Bangle.accelWr(0x1B, 0x00);
  }
  Bluetooth.setConsole(true);
  try { NRF.setServices({}, {uart:true, hid:undefined}); } catch (e) {}
  setTimeout(function() {
    try { NRF.sleep(); } catch (e) {}
    NRF.on('disconnect', deco_BT);
    vit = parseFloat(require("Storage").read("vit"));
    if (isNaN(vit)) vit = 0;
    vit_pre = vit;
    Bangle.setLCDPower(1);
  }, 1000*0.2);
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

function cor_int2() {
  cor_int = vit / 1.44;
}

function horloge() {
  cum_cor = cum_cor + cor_int;
  if (vit != vit_pre) {
    cor_int2();
    changeInterval(interval_boucle, 60000 - cor_int);
    sav_vit();
    vit_pre = vit;
  }
  horvir = horvir + 60000;
  d = new Date(horvir + 1000);
  if (mode == 'montre') {
    heu = d.getHours();
    MAJ_heu();
    if (dizheu != dizheupre) {
      aff_dizheu();
      dizheupre = dizheu;
    }
    if (uniheu != uniheupre) {
      aff_uniheu();
      uniheupre = uniheu;
    }
    min = d.getMinutes();
    MAJ_min();
    if (dizmin != dizminpre) {
      aff_dizmin();
      dizminpre = dizmin;
    }
    if (unimin != uniminpre) {
      aff_unimin();
      uniminpre = unimin;
    }
  } else if (mode == 'calend') {
    jou = d.getDay();
    MAJ_jou();
    if (joupre != jou) {
      aff_jou();
      joupre = jou;
    }
    dat = d.getDate();
    MAJ_dat();
    if (dizdat != dizdatpre) {
      aff_dizdat();
      dizdatpre = dizdat;
    }
    if (unidat != unidatpre) {
      aff_unidat();
      unidatpre = unidat;
    }
    moi = d.getMonth();
    MAJ_moi();
    if (dizmoi != dizmoipre) {
      aff_dizmoi();
      dizmoipre = dizmoi;
    }
    if (unimoi != unimoipre) {
      aff_unimoi();
      unimoipre = unimoi;
    }
  } else if (mode == 'menu') {
    MAJ_cha();
    chargeur = Bangle.isCharging();
    if (chargeur == true || chargeur != chargeur_prec || charge != charge_prec) {
      aff_cha();
    }
    chargeur_prec = chargeur;
    charge_prec = charge;
  }
}

function transformer(poly, xmin, ymin, sx, sy) {
  var p, i;
  p = new Int16Array(poly.length);
  for (i = 0; i < poly.length; i += 2) {
    p[i] = Math.round((poly[i] - xmin) * sx);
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

function variables() {
  horvir = Date.now();
  dem = 0;
  cor_int = 0;
  cum_cor = 0;
  tempoTimer = 0;
  interval_boucle = 0;
  interval_cligno = 0;
  charge_prec = 0;
  mode = 'montre';
  gps_listener = 0;
  flash = false;
  gps = false;
  chargeur_prec = false;
  chargeur = false;
  BLE = 'BT off';
  glyphes = {};
  dizheupre = '-';
  uniheupre = '-';
  dizminpre = '-';
  uniminpre = '-';
  joupre = '-';
  dizdatpre = '-';
  unidatpre = '-';
  dizmoipre = '-';
  unimoipre = '-';
}

function aff_dizheu() {
  g.setColor(0,0,0);
  g.fillRect(0, 0, 61, 87);
  g.setColor(1,1,0);
  g.drawImage(glyphes[dizheu],0,0);
}

function moins() {
  g.setColor(1,1,0);
  g.fillRect(94, 128, 175, 175);
  g.setColor(0,0,0);
  g.fillRect(121, 147, 148, 156);
}

function aff_uniheu() {
  g.setColor(0,0,0);
  g.fillRect(75, 0, 136, 87);
  g.setColor(1,1,0);
  g.drawImage(glyphes[uniheu],75,0);
}

function avance() {
  Bangle.setLocked(false);
  Bangle.setLCDBrightness(1);
  vit = Math.round((vit + 0.1) * 10) / 10;
  if (vit > 9.9) {
    vit = 9.9;
  } else {
    aff_vit();
  }
}

function cree_caract() {
  var largeur, hauteur;
  g.setFont("Vector", 100);
  hauteur = 88;
  largeur = 62;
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
  hauteur = 88;
  largeur = 34;
  glyphes.x0 = creerGlyph("0", largeur, hauteur);
  glyphes.x1 = creerGlyph("1", largeur, hauteur);
  glyphes.x2 = creerGlyph("2", largeur, hauteur);
  glyphes.x3 = creerGlyph("3", largeur, hauteur);
  glyphes.x4 = creerGlyph("4", largeur, hauteur);
  glyphes.x5 = creerGlyph("5", largeur, hauteur);
  glyphes.x6 = creerGlyph("6", largeur, hauteur);
  glyphes.x7 = creerGlyph("7", largeur, hauteur);
  glyphes.x8 = creerGlyph("8", largeur, hauteur);
  glyphes.x9 = creerGlyph("9", largeur, hauteur);
  hauteur = 88;
  largeur = 176;
  glyphes.zDIM = creerGlyph("DIM", largeur, hauteur);
  glyphes.zLUN = creerGlyph("LUN", largeur, hauteur);
  glyphes.zMAR = creerGlyph("MAR", largeur, hauteur);
  glyphes.zMER = creerGlyph("MER", largeur, hauteur);
  glyphes.zJEU = creerGlyph("JEU", largeur, hauteur);
  glyphes.zVEN = creerGlyph("VEN", largeur, hauteur);
  glyphes.zSAM = creerGlyph("SAM", largeur, hauteur);
  hauteur = 40;
  largeur = 70;
  glyphes.zBTon = creerGlyph("BTon", largeur, hauteur);
  glyphes.zBTof = creerGlyph("BTof", largeur, hauteur);
  glyphes.zAPPS = creerGlyph("APPS", largeur, hauteur);
  glyphes.zSYNC = creerGlyph("SYNC", largeur, hauteur);
  glyphes.zGPS = creerGlyph("GPS", largeur, hauteur);
}

function aff_dizmin() {
  g.setColor(0,0,0);
  g.fillRect(38, 88, 99, 175);
  g.setColor(0,1,1);
  g.drawImage(glyphes[dizmin], 38, 88);
}

function aff_unimin() {
  g.setColor(0,0,0);
  g.fillRect(113, 88, 174, 175);
  g.setColor(0,1,1);
  g.drawImage(glyphes[unimin], 113, 88);
}

function recule() {
  Bangle.setLocked(false);
  Bangle.setLCDBrightness(1);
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

function aff_jou() {
  g.setColor(0,0,0);
  g.fillRect(0, 0, 175, 87);
  g.setColor(1,1,0);
  g.drawImage(glyphes[glyjou], 0, 0);
}

function aff_vit() {
  g.setColor(0,0,0);
  g.fillRect(94, 79, 175, 127);
  g.setColor(1,1,0);
  g.setBgColor(0,0,0);
  g.setFont("Vector",43);
  g.setFontAlign(0,-1);
  g.drawString(vit,136,83,true);
}

function aff_dizdat() {
  g.setColor(0,0,0);
  g.fillRect(0, 88, 33, 175);
  g.setColor(0,1,1);
  g.drawImage(glyphes[dizdat], 0, 88);
}

function aff_BLE() {
  if (mode == 'menu') {
    if (BLE == 'BT on') {
      g.setColor(0,1,0);
      g.fillRect(0, 0, 82, 51);
      g.setBgColor(0,1,0);
      g.setColor(1,1,0);
      g.drawImage(glyphes.zBTon, 6, 6);
    } else if (BLE == 'BT off') {
      g.setColor(1,0,0);
      g.fillRect(0, 0, 82, 51);
      g.setBgColor(1,0,0);
      g.setColor(1,1,0);
      g.drawImage(glyphes.zBTof, 6, 6);
    }
  }
}

function aff_unidat() {
  g.setColor(0,0,0);
  g.fillRect(40, 88, 73, 175);
  g.setColor(0,1,1);
  g.drawImage(glyphes[unidat],40, 88);
}

function aff_ponc() {
  g.setColor(0,1,1);
  g.fillPoly([93,88,100,88,82,176,75,176]);
}

function aff_dizmoi() {
  g.setColor(0,0,0);
  g.fillRect(102, 88, 135, 175);
  g.setColor(0,1,1);
  g.drawImage(glyphes[dizmoi], 102, 88);
}

function sav_vit() {
  require("Storage").write("vit", "" + vit);
}

function affmon() {
  mode = 'montre';
  g.setBgColor(0,0,0);
  g.clear();
  d = d = new Date(horvir + 1000);
  heu = d.getHours();
  MAJ_heu();
  aff_dizheu();
  dizheupre = dizheu;
  aff_uniheu();
  uniheupre = uniheu;
  min = d.getMinutes();
  MAJ_min();
  aff_dizmin();
  dizminpre = dizmin;
  aff_unimin();
  uniminpre = unimin;
}

function bluetooth() {
  if (BLE == 'BT off') {
    coup_GPS();
    allu_BT();
  } else if (BLE == 'BT on') {
    coup_BT();
  }
}

function aff_unimoi() {
  g.setColor(0,0,0);
  g.fillRect(142, 88, 175, 175);
  g.setColor(0,1,1);
  g.drawImage(glyphes[unimoi], 142, 88);
}

function allu_BT() {
  try { NRF.wake(); } catch (e) {}
  BLE = 'BT on';
  aff_BLE();
}

function aff_cha() {
  g.setColor(0,0,0);
  g.fillRect(83, 0, 93, 175);
  if (chargeur == true) {
    g.setColor(1,0,1);
  } else {
    g.setColor(0,1,0);
  }
  if (charge > 0) {
    g.fillRect(83, 176-charge, 93, 175);
  }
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

function affcal() {
  mode = 'calend';
  g.setBgColor(0,0,0);
  g.clear();
  aff_ponc();
  d = d = new Date(horvir + 1000);
  jou = d.getDay();
  MAJ_jou();
  aff_jou();
  joupre = jou;
  dat = d.getDate();
  MAJ_dat();
  aff_dizdat();
  dizdatpre = dizdat;
  aff_unidat();
  unidatpre = unidat;
  moi = d.getMonth();
  MAJ_moi();
  aff_dizmoi();
  dizmoipre = dizmoi;
  aff_unimoi();
  unimoipre = unimoi;
}

function aff_lanceur() {
  g.setColor(0,0,1);
  g.fillRect(0, 62, 82, 113);
  g.setBgColor(0,0,1);
  g.setColor(1,1,0);
  g.drawImage(glyphes.zAPPS, 6, 68);
}

function lanceur() {
  sav_vit();
  coup_BT();
  coup_GPS();
  clearTimeout();
  Bangle.removeAllListeners('touch');
  Bangle.removeAllListeners('lock');
  clearWatch();
  Bangle.showLauncher();
}

function MAJ_heu() {
  dizheu = 'z' + String(String(Math.floor(heu / 10)));
  uniheu = 'z' + String(String(heu).slice(-1));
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

function MAJ_min() {
  dizmin = 'z' + String(String(Math.floor(min / 10)));
  unimin = 'z' + String(String(min).slice(-1));
}

function MAJ_jou() {
  if (jou == 0) {
    glyjou = 'zDIM';
  } else if (jou == 1) {
    glyjou = 'zLUN';
  } else if (jou == 2) {
    glyjou = 'zMAR';
  } else if (jou == 3) {
    glyjou = 'zMER';
  } else if (jou == 4) {
    glyjou = 'zJEU';
  } else if (jou == 5) {
    glyjou = 'zVEN';
  } else if (jou == 6) {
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
      g.drawImage(glyphes.zSYNC, 6, 130);
    }
  } else if (gps == true) {
    interval_cligno = setInterval(cligno, 500);
  }
}

function MAJ_dat() {
  dizdat = 'x' + String(String(Math.floor(dat / 10)));
  unidat = 'x' + String(String(dat).slice(-1));
}

function cligno() {
  if (flash == false) {
    flash = true;
    g.setColor(0,1,0);
    g.fillRect(0, 124, 82, 175);
    g.setBgColor(0,1,0);
    g.setColor(1,1,0);
    g.drawImage(glyphes.zSYNC, 6, 130);
  } else if (flash == true) {
    flash = false;
    g.setColor(1,1,0);
    g.fillRect(0, 124, 82, 175);
    g.setBgColor(1,1,0);
    g.setColor(0,1,0);
    g.drawImage(glyphes.zGPS, 4, 130);
  }
}

function MAJ_moi() {
  moi_maj = moi + 1;
  dizmoi = 'x' + String(String(Math.floor(moi_maj / 10)));
  unimoi = 'x' + String(String(moi_maj).slice(-1));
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
  coup_GPS();
  Bangle.removeAllListeners('touch');
  mode = 'montre';
  sav_vit();
  initialisation();
}

Bangle.setLocked(true);
nettoyage();
g.setBgColor(1,1,0);
g.clear();
g.setColor(0,0,0);
g.setFont("Vector",43);
g.setFontAlign(0,-1);
g.drawString('Cadran+',91,5,true);
g.drawString('Jeff',90,47,true);
g.drawString('Nash',90,91,true);
g.drawString('2026',90,133,true);
variables();
cree_caract();
setTimeout(function() {
  initialisation();
  setWatch(function() {
    if (tempoTimer > 0) {
      clearTimeout(tempoTimer);
      tempoTimer = 0;
    }
    if (mode == 'montre') {
      tempoTimer = setTimeout(function() { tempoTimer = 0; affmon(); }, 5000);
      affcal();
    } else if (mode == 'calend') {
      g.setBgColor(0,0,0);
      g.clear();
      menu();
    } else if (mode == 'menu') {
      Bangle.removeAllListeners('touch');
      coup_BT();
      coup_GPS();
      mode = 'montre';
      affmon();
    }
  }, BTN1, {"repeat":true,"edge":"rising","debounce":10});
}, 1000*3);
