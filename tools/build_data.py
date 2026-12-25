#!/usr/bin/env python3
"""
OIR Data Viewer (web) – data bundle builder
============================================

Converts the ICRP OIR electronic-annex data folder (IRData/*.ird, optional
RadonData.txt) and, optionally, the original help file (OIRDataViewerHelp.chm)
into an *encrypted* bundle that the static web app in this repository can load.

  * every .ird file is validated with a full binary parser, gzip-compressed and
    encrypted with AES-256-GCM (random 96-bit IV per file);
  * the key is derived from the access password with PBKDF2-HMAC-SHA256;
  * an encrypted manifest holds the nuclide index, e(50) summaries (for instant
    "Radionuclides" tab look-ups), half-lives, radon data and help pages;
  * file names are opaque, so the repository reveals nothing about its content.

Usage
-----
    pip install cryptography beautifulsoup4
    python tools/build_data.py --ird-dir /path/to/IRData \
        [--chm /path/to/OIRDataViewerHelp.chm] [--password redpass] [--out data]

The default password is "redpass".  Re-run the script after changing the
password or after adding .ird files; then commit the new data/ folder.
"""
import argparse, base64, datetime, gzip, hashlib, html, io, json, os, re, secrets
import shutil, struct, subprocess, sys, tempfile

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    from cryptography.hazmat.primitives import hashes
except ImportError:  # pragma: no cover
    sys.exit("This script needs the 'cryptography' package:  pip install cryptography")

HERE = os.path.dirname(os.path.abspath(__file__))
FORMAT_VERSION = 1
PBKDF2_ITER = 250_000

EL = ['H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca','Sc',
      'Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr','Rb','Sr','Y','Zr','Nb',
      'Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe','Cs','Ba','La','Ce','Pr','Nd','Pm',
      'Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu','Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl',
      'Pb','Bi','Po','At','Rn','Fr','Ra','Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm',
      'Md','No','Lr']
N_DOSE = 61            # 30 organs male + 30 organs female + e(50)
N_AMAD = 11            # 0.001 ... 20 um


# --------------------------------------------------------------------------- .ird parser
class IrdError(Exception):
    pass


class _R:
    def __init__(self, b): self.b, self.p = b, 0
    def need(self, n):
        if self.p + n > len(self.b): raise IrdError(f"unexpected end of file at {self.p}")
    def u8(self): self.need(1); v = self.b[self.p]; self.p += 1; return v
    def u16(self): self.need(2); v = struct.unpack_from('<H', self.b, self.p)[0]; self.p += 2; return v
    def f32(self): self.need(4); v = struct.unpack_from('<f', self.b, self.p)[0]; self.p += 4; return v
    def fa(self, n):
        self.need(4 * n); v = struct.unpack_from('<%df' % n, self.b, self.p); self.p += 4 * n; return list(v)
    def pstr(self):
        n = self.u8(); self.need(n); s = self.b[self.p:self.p + n].decode('latin-1'); self.p += n; return s
    def peek_pstr(self):
        n = self.b[self.p]; return self.b[self.p + 1:self.p + 1 + n].decode('latin-1')
    def nid(self):
        e = self.u8(); self.need(5); n = self.b[self.p]
        if e >= len(EL) or n > 4: raise IrdError(f"bad nuclide id at {self.p}")
        m = self.b[self.p + 1:self.p + 1 + n].decode('latin-1'); self.p += 5
        return f"{EL[e]}-{m}"


def parse_ird(data):
    """Full parse (same algorithm as assets/ird.js).  Returns a dict."""
    r = _R(data)
    if len(data) < 0x40 or data[4:7] != b'PHE':
        raise IrdError('not an OIR .ird file')
    hdr = data[4:0x2b].decode('latin-1')
    name = None
    for L in range(3, 10):
        nm = data[0x2b:0x2b + L].decode('latin-1')
        if '-' not in nm: continue
        e = data[0x2b + L]
        if e < len(EL) and nm.split('-')[0] == EL[e]:
            ml = data[0x2c + L]
            if ml <= 4 and nm.split('-')[1] == data[0x2d + L:0x2d + L + ml].decode('latin-1'):
                name = nm; break
    if name is None: raise IrdError('cannot read nuclide name')
    r.p = 0x2b + len(name)
    nid = r.nid()

    def content():
        out = []
        for _ in range(r.u8()):
            mn = r.nid(); bits = r.u8(); series = {}
            for k in range(8):
                if bits >> k & 1:
                    series[k] = r.fa(r.u16())
            out.append({'measured': mn, 'series': series})
        return out

    def rec():
        nm = r.pstr()
        if r.u8() != 0: raise IrdError(f'record terminator expected at {r.p}')
        fA = r.f32(); dose = r.fa(N_DOSE)
        return {'name': nm, 'fA': fA, 'dose': dose, 'content': content()}

    inj = [rec() for _ in range(r.u8())]
    ing = [rec() for _ in range(r.u8())]
    inh = []
    for _ in range(r.u8()):
        save = r.p
        nm = r.pstr()
        if r.u8() != 0: raise IrdError(f'record terminator expected at {r.p}')
        fA = r.f32()
        if r.p < len(data) and r.peek_pstr() == nm:          # aerosol: 11 AMAD records follow
            recs = [rec() for _ in range(N_AMAD)]
            inh.append({'name': nm, 'fA': fA, 'kind': 'aerosol', 'recs': recs})
        else:                                                # gas/vapour: single record
            r.p = save
            inh.append({'name': nm, 'fA': fA, 'kind': 'gas', 'recs': [rec()]})
    gas = []
    if r.p < len(data):
        for _ in range(r.u8()):
            g = rec(); gas.append(g)
    if r.p != len(data):
        raise IrdError(f'{len(data) - r.p} unparsed bytes at end of file')
    return {'name': name, 'nid': nid, 'header': hdr, 'inj': inj, 'ing': ing, 'inh': inh, 'gas': gas}


# --------------------------------------------------------------------------- RadonData.txt
RADON_TYPES = ['gas', 'radon_indoor', 'radon_mine', 'radon_cave', 'thoron_indoor', 'thoron_mine']


def parse_radon(text):
    """Layout reverse-engineered from OIR_Data_Viewer.exe (U_RadonData):
    6 blocks x 31 lines: 1 caption line, 29 organ lines (organs 0..28), 1 effective-dose line.
    gas block   : organ line = M,F for [ing Rn-222, inh Rn-222, inh Rn-220]; eff line = 3 values
    progeny blk : organ line = M x [unattached, attached, total], F x [...];  eff line = 1 value"""
    lines = text.replace('\r\n', '\n').replace('\r', '\n').split('\n')
    out = {}
    for t, key in enumerate(RADON_TYPES):
        base = t * 31
        male, female = [[None] * 30 for _ in range(3)], [[None] * 30 for _ in range(3)]
        for o in range(29):
            tok = [float(x.replace(',', '.')) for x in lines[base + 1 + o].split()]
            for row in range(3):
                if t == 0:
                    male[row][o], female[row][o] = tok[2 * row], tok[2 * row + 1]
                else:
                    male[row][o], female[row][o] = tok[row], tok[row + 3]
        eff = [float(x.replace(',', '.')) for x in lines[base + 30].split()]
        out[key] = {'caption': lines[base].strip(), 'male': male, 'female': female,
                    'eff': eff[:3] if t == 0 else eff[:1]}
    return out


# --------------------------------------------------------------------------- help (CHM)
def extract_help(chm_path):
    try:
        from bs4 import BeautifulSoup
    except ImportError:
        print('  ! beautifulsoup4 not installed - help pages skipped'); return None
    seven = shutil.which('7z') or shutil.which('7za')
    if not seven:
        print('  ! 7z not found - help pages skipped'); return None
    tmp = tempfile.mkdtemp()
    subprocess.run([seven, 'x', '-y', '-o' + tmp, chm_path], check=True, stdout=subprocess.DEVNULL)
    keep = {'p', 'b', 'i', 'em', 'strong', 'sub', 'sup', 'br', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
            'h3', 'h4', 'ul', 'ol', 'li', 'a', 'span', 'div', 'font'}
    pages = {}
    for key, fn in [('about', 'About.htm'), ('keyterms', 'KeyTerms.htm'), ('idc', 'IDC_TG.htm'),
                    ('licence', 'Licence.htm'), ('radon', 'Radon.htm'), ('dpum', 'DPUM.htm'),
                    ('dpui_rad', 'DPUI_Rad.htm'), ('dpui_mat', 'DPUI_Mat.htm'), ('addrn', 'AddRNDialog.htm'),
                    ('interface', 'Interface.htm')]:
        p = os.path.join(tmp, 'HTML', fn)
        if not os.path.exists(p): continue
        soup = BeautifulSoup(open(p, encoding='latin-1').read(), 'html.parser')
        for t in soup(['script', 'style', 'img', 'map', 'object', 'head', 'title', 'meta']): t.decompose()
        body = soup.body or soup
        for t in body.find_all(True):
            if t.name == 'nobr': t.unwrap(); continue
            if t.name not in keep: t.unwrap(); continue
            attrs = {}
            if t.name == 'a' and t.get('href', '').startswith('#'): attrs['href'] = t['href']
            if t.get('id'): attrs['id'] = t['id']
            if t.name in ('td', 'th'):
                for a in ('colspan', 'rowspan'):
                    if t.get(a): attrs[a] = t[a]
            if t.name == 'a' and 'href' not in attrs and 'id' not in attrs: t.unwrap(); continue
            t.attrs = attrs
        h = body.decode_contents()
        h = re.sub(r'\s+', ' ', h).strip()
        pages[key] = h
    shutil.rmtree(tmp, ignore_errors=True)
    return pages


# --------------------------------------------------------------------------- crypto
def derive_key(password, salt, it):
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=it).derive(password.encode())


def seal(key, raw):
    iv = secrets.token_bytes(12)
    return iv + AESGCM(key).encrypt(iv, gzip.compress(raw, 9, mtime=0), None)


def f7(x):  # shortest float32-faithful representation
    return float('%.7g' % x)


# --------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--ird-dir', required=True, help='folder containing *.ird (and optionally RadonData.txt)')
    ap.add_argument('--chm', help='OIRDataViewerHelp.chm (optional, needs 7z + beautifulsoup4)')
    ap.add_argument('--password', default='redpass')
    ap.add_argument('--out', default=os.path.join(HERE, '..', 'data'))
    ap.add_argument('--iterations', type=int, default=PBKDF2_ITER)
    a = ap.parse_args()

    out = os.path.abspath(a.out)
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):                       # clean previous bundle
        if f.endswith('.bin') or f == 'meta.json': os.remove(os.path.join(out, f))

    salt = secrets.token_bytes(16)
    key = derive_key(a.password, salt, a.iterations)
    hl = json.load(open(os.path.join(HERE, 'halflives_icrp107.json')))

    files = sorted(f for f in os.listdir(a.ird_dir) if f.lower().endswith('.ird'))
    if not files: sys.exit('no .ird files found in ' + a.ird_dir)
    nuclides, total_raw = [], 0
    for fn in files:
        raw = open(os.path.join(a.ird_dir, fn), 'rb').read()
        try:
            d = parse_ird(raw)
        except IrdError as ex:
            print(f'  ! {fn}: skipped ({ex})'); continue
        opaque = hashlib.sha256(salt + d['name'].encode()).hexdigest()[:16] + '.bin'
        open(os.path.join(out, opaque), 'wb').write(seal(key, raw))
        total_raw += len(raw)
        sym, mass = d['name'].split('-')
        summ = {
            'inj': [{'n': x['name'], 'fA': f7(x['fA']), 'e': f7(x['dose'][60])} for x in d['inj']],
            'ing': [{'n': x['name'], 'fA': f7(x['fA']), 'e': f7(x['dose'][60])} for x in d['ing']],
            'inh': [{'n': x['name'], 'fA': f7(x['fA']), 'k': x['kind'],
                     'e': [f7(r['dose'][60]) for r in x['recs']]} for x in d['inh']],
            'gas': [{'n': x['name'], 'fA': f7(x['fA']), 'e': f7(x['dose'][60])} for x in d['gas']],
        }
        meas = sorted({c['measured'] for grp in (d['inj'], d['ing']) for x in grp for c in x['content']}
                      | {c['measured'] for m in d['inh'] for r in m['recs'] for c in r['content']})
        nuclides.append({'id': d['name'], 'el': sym, 'Z': EL.index(sym) + 1, 'A': mass, 'f': opaque,
                         'hl': hl.get(d['name']), 'meas': meas,
                         'mhl': {m: hl.get(m) for m in meas if m != d['name']},
                         'hdr': d['header'].strip(), 'sum': summ})
        print(f'  + {d["name"]:8s} {len(raw):>8,d} B  inj {len(d["inj"])}  ing {len(d["ing"])}  '
              f'inh {len(d["inh"])}  gas {len(d["gas"])}  measured {",".join(meas)}')

    radon = None
    rp = os.path.join(a.ird_dir, 'RadonData.txt')
    if os.path.exists(rp):
        try:
            radon = parse_radon(open(rp, encoding='latin-1').read()); print('  + RadonData.txt')
        except Exception as ex:
            print('  ! RadonData.txt could not be parsed:', ex)
    else:
        print('  - RadonData.txt not found (Radon page will ask for it)')

    help_pages = extract_help(a.chm) if a.chm else None
    if help_pages: print(f'  + help pages: {", ".join(help_pages)}')

    manifest = {'format': FORMAT_VERSION, 'built': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
                'nuclides': nuclides, 'radon': radon, 'help': help_pages}
    open(os.path.join(out, 'manifest.bin'), 'wb').write(
        seal(key, json.dumps(manifest, separators=(',', ':'), ensure_ascii=False).encode()))
    meta = {'format': FORMAT_VERSION, 'kdf': 'PBKDF2-SHA256', 'iter': a.iterations,
            'salt': base64.b64encode(salt).decode(), 'cipher': 'AES-256-GCM', 'zip': 'gzip',
            'stamp': secrets.token_hex(4)}
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
    print(f'\n{len(nuclides)} nuclides, {total_raw/1e6:.2f} MB raw -> '
          f'{sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out))/1e6:.2f} MB encrypted in {out}')


if __name__ == '__main__':
    main()
