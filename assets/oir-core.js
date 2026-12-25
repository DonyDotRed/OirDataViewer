/* OIR Data Viewer (web) — core: constants, crypto, .ird binary parser, formatting.
 * The .ird layout was reverse-engineered from the ICRP OIR Data Viewer v4.01.04.19 and is
 * mirrored 1:1 by tools/build_data.py (parse_ird).                                           */
(function (G) {
  'use strict';

  const EL = ['H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca','Sc',
    'Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr','Rb','Sr','Y','Zr','Nb','Mo','Tc',
    'Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe','Cs','Ba','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb',
    'Dy','Ho','Er','Tm','Yb','Lu','Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn','Fr',
    'Ra','Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr'];
  const EL_NAME = {H:'Hydrogen',C:'Carbon',P:'Phosphorus',S:'Sulphur',Ca:'Calcium',Fe:'Iron',Co:'Cobalt',
    Zn:'Zinc',Sr:'Strontium',Y:'Yttrium',Zr:'Zirconium',Nb:'Niobium',Mo:'Molybdenum',Tc:'Technetium',
    Ru:'Ruthenium',Sb:'Antimony',Te:'Tellurium',I:'Iodine',Cs:'Caesium',Ba:'Barium',La:'Lanthanum',
    Ce:'Cerium',Pr:'Praseodymium',Nd:'Neodymium',Pm:'Promethium',Sm:'Samarium',Eu:'Europium',
    Gd:'Gadolinium',Tb:'Terbium',Dy:'Dysprosium',Ho:'Holmium',Er:'Erbium',Tm:'Thulium',Yb:'Ytterbium',
    Lu:'Lutetium',Ir:'Iridium',Pb:'Lead',Bi:'Bismuth',Po:'Polonium',Rn:'Radon',Ra:'Radium',Ac:'Actinium',
    Th:'Thorium',Pa:'Protactinium',U:'Uranium',Np:'Neptunium',Pu:'Plutonium',Am:'Americium',Cm:'Curium',
    Bk:'Berkelium',Cf:'Californium',Es:'Einsteinium',Fm:'Fermium',Ni:'Nickel',Mn:'Manganese',Cr:'Chromium',
    Ag:'Silver',Au:'Gold',Hg:'Mercury',Tl:'Thallium',Na:'Sodium',K:'Potassium',Rb:'Rubidium',Se:'Selenium'};

  /* Time grid of the reference bioassay functions (days) – 275 points, from the original program. */
  const T = (() => {
    const a = [0, 1 / 24, 2 / 24];
    const seg = (from, to, step) => { for (let x = from; x <= to + 1e-9; x += step) a.push(+x.toFixed(6)); };
    seg(0.125, 2, 0.125); seg(2.25, 5, 0.25); seg(5.5, 10, 0.5); seg(11, 100, 1); seg(110, 360, 10);
    a.push(365); seg(370, 1090, 10); a.push(1095); seg(1100, 3600, 100); a.push(3650); seg(4000, 18000, 1000);
    a.push(18250);
    return Float64Array.from(a);
  })();
  if (T.length !== 275) console.error('time grid length', T.length);

  const AMAD = [0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3, 5, 10, 20];
  const AMAD_DEFAULT = 8;  // 5 µm

  /* Target organs – enum TICRPTargetOrgan.  Dose array = 30 male, 30 female, e(50). */
  const ORGANS = [
    ['R_marrow','Bone marrow','적색골수'], ['Colon','Colon','결장'], ['Lungs','Lung','폐'],
    ['St_wall','Stomach','위'], ['Breast','Breast','유방'], ['Ovaries','Ovaries','난소'],
    ['Testes','Testes','고환'], ['UB_wall','Urinary bladder','방광'], ['Oesophagus','Oesophagus','식도'],
    ['Liver','Liver','간'], ['Thyroid','Thyroid','갑상선'], ['Endost_BS','Bone surface','골표면'],
    ['Brain','Brain','뇌'], ['S_glands','Salivary glands','침샘'], ['Skin','Skin','피부'],
    ['Adrenals','Adrenals','부신'], ['ET','ET of HRTM','흉곽외기도(ET)'], ['GB_wall','Gall bladder','담낭'],
    ['Ht_wall','Heart','심장'], ['Kidneys','Kidneys','신장'], ['LN_Total','Lymphatic nodes','림프절'],
    ['Muscle','Muscle','근육'], ['O_mucosa','Oral mucosa','구강점막'], ['Pancreas','Pancreas','췌장'],
    ['Prostate','Prostate','전립선'], ['SI_wall','Small intestine','소장'], ['Spleen','Spleen','비장'],
    ['Thymus','Thymus','흉선'], ['Uterus','Uterus','자궁'], ['Remainder','Remainder','잔여조직']
  ].map(([k, en, ko], i) => ({ i, k, en, ko }));
  /* ICRP 103 tissue weighting factors, used only for the in-app consistency check. */
  const WT = { 0: .12, 1: .12, 2: .12, 3: .12, 4: .12, 7: .04, 8: .04, 9: .04, 10: .04, 11: .01, 12: .01, 13: .01, 14: .01, 29: .12 };

  /* Source regions – enum TICRPSourceOrgan (bit index in the .ird bitset). */
  const SRC = {
    0: { en: 'Skeleton*', ko: '골격*', hint: 'Sum of the content in bone surface, bone volume, bone marrow and skeleton blood fraction (blood fraction 0.07)' },
    1: { en: 'Thyroid*', ko: '갑상선*', hint: 'Sum of the content in thyroid and thyroid blood fraction (blood fraction 0.0006)' },
    2: { en: 'Liver*', ko: '간*', hint: 'Sum of the content in liver and liver blood fraction (blood fraction 0.1)' },
    3: { en: 'Lungs*', ko: '폐*', hint: 'Sum of the content in bronchioles, bronchi, thoracic lymph nodes, alveolar-interstitial region, other thoracic lung tissues and thoracic lung blood fraction (blood fraction 0.125)' },
    4: { en: 'Alimentary Tract*', ko: '소화관*', hint: 'Sum of the content in stomach, small intestine, colon, rectosigmoid and corresponding blood fraction (blood fraction 0.07)' },
    5: { en: 'Whole Body', ko: '전신', hint: 'All relevant compartments of the systemic biokinetic model, HATM and HRTM' },
    6: { en: 'Urine (24-hour sample)', ko: '소변(24시간 시료)', hint: 'Activity in a 24-h urine sample; t = end of the collection period', excreta: true },
    7: { en: 'Faeces (24-hour sample)', ko: '대변(24시간 시료)', hint: 'Activity in a 24-h faecal sample; t = end of the collection period', excreta: true }
  };
  const SRC_ORDER = [5, 6, 7, 3, 4, 0, 2, 1];

  /* Units (factor = value of one unit in SI: Sv or Bq) */
  const DOSE_UNITS = { Sv: 1, mSv: 1e-3, 'µSv': 1e-6 };
  const ACT_UNITS = { Bq: 1, kBq: 1e3, MBq: 1e6, nCi: 37, 'µCi': 3.7e4, mCi: 3.7e7, Ci: 3.7e10 };
  const TIME_UNITS = { d: 1, h: 1 / 24, y: 365 };   // value in days of one unit (50 y = 18250 d, as in the annex)

  /* ------------------------------------------------------------------ crypto & loading */
  const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b64e = u8 => btoa(String.fromCharCode.apply(null, u8));

  async function deriveKey(password, meta) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64d(meta.salt), iterations: meta.iter },
      base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
  }
  async function exportKey(key) { return b64e(new Uint8Array(await crypto.subtle.exportKey('raw', key))); }
  async function importKey(b64) { return crypto.subtle.importKey('raw', b64d(b64), { name: 'AES-GCM' }, true, ['decrypt']); }

  async function gunzip(buf) {
    if (typeof DecompressionStream === 'undefined') throw new Error('DecompressionStream unsupported');
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([buf]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer();
  }
  async function openSealed(key, buf) {
    const u8 = new Uint8Array(buf);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.subarray(0, 12) }, key, u8.subarray(12));
    return gunzip(plain);
  }

  /* ------------------------------------------------------------------ .ird parser */
  function parseIrd(buf) {
    const b = new Uint8Array(buf), dv = new DataView(buf);
    let p = 0;
    const need = n => { if (p + n > b.length) throw new Error('unexpected end of .ird at ' + p); };
    const u8 = () => { need(1); return b[p++]; };
    const u16 = () => { need(2); const v = dv.getUint16(p, true); p += 2; return v; };
    const f32 = () => { need(4); const v = dv.getFloat32(p, true); p += 4; return v; };
    const fa = n => { need(4 * n); const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = dv.getFloat32(p + 4 * i, true); p += 4 * n; return a; };
    const str = (o, n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(b[o + i]); return s; };
    const pstr = () => { const n = u8(); need(n); const s = str(p, n); p += n; return s; };
    const nid = () => { const e = u8(); need(5); const n = b[p]; const m = str(p + 1, n); p += 5; return EL[e] + '-' + m; };

    if (str(4, 3) !== 'PHE') throw new Error('not an OIR .ird file');
    let name = null;
    for (let L = 3; L < 10 && !name; L++) {
      const nm = str(0x2b, L); if (nm.indexOf('-') < 0) continue;
      const [sy, ms] = nm.split('-'); const e = b[0x2b + L];
      if (EL[e] === sy && b[0x2c + L] <= 4 && str(0x2d + L, b[0x2c + L]) === ms) name = nm;
    }
    if (!name) throw new Error('cannot read nuclide name');
    p = 0x2b + name.length; nid();

    const content = () => {
      const out = [], n = u8();
      for (let i = 0; i < n; i++) {
        const measured = nid(), bits = u8(), series = {};
        for (let k = 0; k < 8; k++) if (bits >> k & 1) series[k] = fa(u16());
        out.push({ measured, bits, series });
      }
      return out;
    };
    const rec = () => {
      const nm = pstr(); if (u8() !== 0) throw new Error('record terminator expected at ' + p);
      const fA = f32(), dose = fa(61);
      return { name: nm, fA, dose, content: content() };
    };
    const inj = [], ing = [], inh = [], gas = [];
    for (let n = u8(); n--;) inj.push(rec());
    for (let n = u8(); n--;) ing.push(rec());
    for (let n = u8(); n--;) {
      const save = p, nm = pstr(); u8(); const fA = f32();
      const nextLen = b[p];
      if (p < b.length && str(p + 1, nextLen) === nm && nextLen === nm.length) {
        const recs = []; for (let k = 0; k < 11; k++) recs.push(rec());
        inh.push({ name: nm, fA, kind: 'aerosol', recs });
      } else { p = save; inh.push({ name: nm, fA, kind: 'gas', recs: [rec()] }); }
    }
    if (p < b.length) for (let n = u8(); n--;) gas.push(rec());
    if (p !== b.length) throw new Error((b.length - p) + ' unparsed bytes');
    return { name, inj, ing, inh, gas };
  }

  /* Flatten a parsed nuclide into "exposure options": route -> list of materials. */
  function materialsOf(summary) {
    // works on both the manifest summary {inj,ing,inh,gas} (with .n/.fA/.e) and parsed data
    const out = { inj: [], ing: [], inh: [] };
    (summary.inj || []).forEach((m, i) => out.inj.push({ route: 'inj', idx: i, src: 'inj', name: m.n ?? m.name, fA: m.fA, aerosol: false }));
    (summary.ing || []).forEach((m, i) => out.ing.push({ route: 'ing', idx: i, src: 'ing', name: m.n ?? m.name, fA: m.fA, aerosol: false }));
    (summary.inh || []).forEach((m, i) => out.inh.push({ route: 'inh', idx: i, src: 'inh', name: m.n ?? m.name, fA: m.fA, aerosol: (m.k ?? m.kind) === 'aerosol' }));
    (summary.gas || []).forEach((m, i) => out.inh.push({ route: 'inh', idx: i, src: 'gas', name: m.n ?? m.name, fA: m.fA, aerosol: false }));
    return out;
  }
  /* e(50) from the manifest summary */
  function eSummary(summary, src, idx, amad) {
    const m = summary[src] && summary[src][idx]; if (!m) return NaN;
    return Array.isArray(m.e) ? m.e[amad ?? AMAD_DEFAULT] : m.e;
  }
  /* full record from parsed data */
  function recordOf(data, src, idx, amad) {
    if (src === 'inh') { const m = data.inh[idx]; if (!m) return null; return m.kind === 'aerosol' ? m.recs[amad ?? AMAD_DEFAULT] : m.recs[0]; }
    return (data[src] || [])[idx] || null;
  }

  /* ------------------------------------------------------------------ formatting */
  function fmtFA(x) {
    if (!(x > 0)) return String(x);
    if (x >= 0.1 - 1e-9) return String(+x.toPrecision(3));
    const s = x.toExponential(2).replace(/\.?0+e/, 'e');      // 5.00e-2 -> 5e-2
    return s.replace('e', 'E').replace('+', '');
  }
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '' };
  function fmtNum(x, sig = 2, style = 'E') {
    if (x === null || x === undefined || !isFinite(x)) return '–';
    if (x === 0) return '0';
    const s = x.toExponential(Math.max(0, sig - 1));
    let [m, e] = s.split('e'); e = String(parseInt(e, 10));
    if (style === 'x10') return m + '×10' + e.replace(/./g, c => SUP[c] ?? c);
    if (style === 'plain' && Math.abs(+e) <= 3) return String(+x.toPrecision(sig));
    return m + 'E' + e;
  }
  function fmtTime(t, unit) {
    const v = t / TIME_UNITS[unit];
    if (v === 0) return '0';
    return String(+v.toFixed(6));
  }
  /* material label, as in the original viewer */
  function materialLabel(m, opt = {}) {
    if (!m) return '';
    const fa = 'f' + (opt.html ? '<sub>A</sub>' : 'A') + '=' + fmtFA(m.fA);
    if (m.route === 'inj') return opt.short ? 'Injection' : 'Injection';
    if (m.route === 'ing') return `${clean(m.name)}, ${fa}`;
    const mm = /^\(([A-Z0-9]+)\)\s*(.*)$/.exec(clean(m.name));
    if (m.aerosol) return mm ? `Aerosols Type ${mm[1]}${mm[2] ? ', ' + mm[2] : ''}, ${fa}` : `Aerosols ${clean(m.name)}, ${fa}`;
    return mm ? `Gas or vapour Type ${mm[1]}${mm[2] ? ', ' + mm[2] : ''}, ${fa}` : `Gas or vapour, ${clean(m.name)}, ${fa}`;
  }
  function clean(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function fmtHL(hl) {
    if (!hl) return '';
    const [v, u] = hl; const num = v >= 1e5 ? fmtNum(v, 3) : String(+v.toPrecision(4));
    return num + ' ' + ({ y: 'y', d: 'd', h: 'h', min: 'min', s: 's' }[u] || u);
  }
  function nucSortKey(id) { const [s, m] = id.split('-'); return [EL.indexOf(s), parseInt(m, 10), m.replace(/\d+/, '')]; }
  function cmpNuc(a, b) { const x = nucSortKey(a), y = nucSortKey(b); return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0); }

  /* ------------------------------------------------------------------ radon text */
  const RADON_TYPES = ['gas', 'radon_indoor', 'radon_mine', 'radon_cave', 'thoron_indoor', 'thoron_mine'];
  function parseRadon(text) {
    const L = text.replace(/\r\n?/g, '\n').split('\n');
    const num = s => { const v = parseFloat(s.replace(',', '.')); if (!(v >= 0)) throw new Error('bad number: ' + s); return v; };
    const out = {};
    RADON_TYPES.forEach((key, t) => {
      const base = t * 31, male = [[], [], []], female = [[], [], []];
      for (let o = 0; o < 29; o++) {
        const line = L[base + 1 + o]; if (line === undefined) throw new Error('RadonData.txt too short');
        const tok = line.trim().split(/\s+/).map(num);
        for (let r = 0; r < 3; r++) {
          if (t === 0) { male[r][o] = tok[2 * r]; female[r][o] = tok[2 * r + 1]; }
          else { male[r][o] = tok[r]; female[r][o] = tok[r + 3]; }
        }
      }
      const eff = (L[base + 30] || '').trim().split(/\s+/).map(num);
      out[key] = { caption: (L[base] || '').trim(), male, female, eff: t === 0 ? eff.slice(0, 3) : eff.slice(0, 1) };
    });
    return out;
  }

  G.OIR = {
    EL, EL_NAME, T, AMAD, AMAD_DEFAULT, ORGANS, WT, SRC, SRC_ORDER, DOSE_UNITS, ACT_UNITS, TIME_UNITS, RADON_TYPES,
    deriveKey, exportKey, importKey, openSealed, parseIrd, materialsOf, eSummary, recordOf, parseRadon,
    fmtFA, fmtNum, fmtTime, fmtHL, materialLabel, clean, cmpNuc
  };
})(typeof window !== 'undefined' ? window : globalThis);
