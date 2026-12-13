# Gera data/curated/constelacoes.json: as 88 constelações da União Astronómica Internacional.
#
# Fontes:
#  - d3-celestial (Olaf Frohn, licença BSD-3): linhas das figuras, fronteiras oficiais (J2000), nomes latinos,
#    genitivos e objetos Messier. Cópia da licença em vendor/d3-celestial-data/LICENSE.txt.
#  - HYG Database 4.1 (David Nash / astronexus, licença CC BY-SA 4.0): estrelas até à magnitude 6,
#    constelação de cada estrela, distância (paralaxe Hipparcos/Gaia), tipo espectral, nomes e letras de Bayer.
#    Os dados derivados do HYG neste ficheiro ficam sob a mesma licença CC BY-SA 4.0.
#
# Valores calculados aqui (e testados em tests/constelacoes.test.mjs):
#  - área de cada constelação a partir das fronteiras (comparada com as áreas oficiais da UAI);
#  - declinação mínima e máxima, hemisfério, e visibilidade a partir de Portugal continental (39° N);
#  - melhor mês para observar ao serão: o mês em que o centro passa no meridiano às 22 h (hora solar).
#
# Uso: python3 scripts/dados/constelacoes.py <pasta data do d3-celestial> <hygdata_v41.csv>
import csv, json, math, sys, datetime

D = sys.argv[1] if len(sys.argv) > 1 else 'node_modules/d3-celestial/data'
HYG = sys.argv[2] if len(sys.argv) > 2 else 'hygdata_v41.csv'
L = lambda f: json.load(open(f'{D}/{f}'))
sys.path.insert(0, 'scripts/dados')
from ceu import PT, STAR_PT, DSO_PT, TYPE_PT  # noqa: E402  (mesmos nomes portugueses do mapa do céu)

LAT_PT = 39.0  # Portugal continental (Lisboa 38,7° — Bragança 41,8°)
MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
ESTACAO = {12: 'inverno', 1: 'inverno', 2: 'inverno', 3: 'primavera', 4: 'primavera', 5: 'primavera', 6: 'verão', 7: 'verão', 8: 'verão', 9: 'outono', 10: 'outono', 11: 'outono'}
GREGO = {'Alp': 'α', 'Bet': 'β', 'Gam': 'γ', 'Del': 'δ', 'Eps': 'ε', 'Zet': 'ζ', 'Eta': 'η', 'The': 'θ', 'Iot': 'ι', 'Kap': 'κ', 'Lam': 'λ', 'Mu': 'μ', 'Nu': 'ν', 'Xi': 'ξ', 'Omi': 'ο', 'Pi': 'π', 'Rho': 'ρ', 'Sig': 'σ', 'Tau': 'τ', 'Ups': 'υ', 'Phi': 'φ', 'Chi': 'χ', 'Psi': 'ψ', 'Ome': 'ω'}


def bayer(b):
    if not b: return ''
    base = b.rstrip('0123456789-')
    num = b[len(base):].lstrip('-')
    g = GREGO.get(base, base)
    return g + (''.join('⁰¹²³⁴⁵⁶⁷⁸⁹'[int(c)] for c in num) if num else '')


def area_deg2(poly):
    """Área de um polígono de fronteira (lista de [ra°, dec°]); as arestas seguem paralelos e meridianos,
    por isso integra-se ∮ sin(dec) dRA. Se o polígono contém um polo, soma-se a calote."""
    s = 0.0; wind = 0.0
    for (a1, d1), (a2, d2) in zip(poly, poly[1:] + poly[:1]):
        da = ((a2 - a1 + 540) % 360) - 180
        wind += da
        s += math.radians(da) * math.sin(math.radians((d1 + d2) / 2))
    if abs(wind) > 180:  # encerra um polo: a região vai da fronteira até ao polo (calote 2π(1 − sen φ))
        return (2 * math.pi - abs(s)) * (180 / math.pi) ** 2
    return abs(s) * (180 / math.pi) ** 2


def has_pole(poly):
    return abs(sum(((b[0] - a[0] + 540) % 360) - 180 for a, b in zip(poly, poly[1:] + poly[:1]))) > 180


def inside(poly, ra, dec):
    """Ponto dentro de polígono, numa projeção azimutal equidistante centrada no polígono (funciona nos polos)."""
    c = centre(poly)
    P = [proj(c, p[0], p[1]) for p in poly]
    x, y = proj(c, ra, dec)
    ins = False
    for (x1, y1), (x2, y2) in zip(P, P[1:] + P[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: ins = not ins
    return ins


def vec(ra, dec):
    r, d = math.radians(ra), math.radians(dec)
    return (math.cos(d) * math.cos(r), math.cos(d) * math.sin(r), math.sin(d))


def centre(poly):
    v = [vec(*p) for p in poly]
    x, y, z = (sum(a[i] for a in v) for i in range(3))
    n = math.sqrt(x * x + y * y + z * z) or 1
    return (math.degrees(math.atan2(y, x)) % 360, math.degrees(math.asin(z / n)))


def proj(c, ra, dec):
    ra0, d0 = map(math.radians, c); r, d = math.radians(ra), math.radians(dec)
    cosc = math.sin(d0) * math.sin(d) + math.cos(d0) * math.cos(d) * math.cos(r - ra0)
    cc = math.acos(max(-1, min(1, cosc))); k = cc / math.sin(cc) if cc > 1e-9 else 1
    return (k * math.cos(d) * math.sin(r - ra0), k * (math.cos(d0) * math.sin(d) - math.sin(d0) * math.cos(d) * math.cos(r - ra0)))


def best_month(ra):
    """Mês em que o ponto de ascensão reta `ra` passa no meridiano às 22 h de tempo solar médio (longitude 0).
    Tempo sidéreo médio de Greenwich pela fórmula da IAU 1982."""
    best = None
    for doy in range(365):
        t = datetime.datetime(2027, 1, 1, 22) + datetime.timedelta(days=doy)
        jd = 2451545.0 + (t - datetime.datetime(2000, 1, 1, 12)).total_seconds() / 86400
        gmst = (280.46061837 + 360.98564736629 * (jd - 2451545.0)) % 360
        diff = abs(((gmst - ra + 540) % 360) - 180)
        if best is None or diff < best[0]: best = (diff, t.month)
    return best[1]


# ---------- estrelas (HYG) ----------
stars = []
for r in csv.DictReader(open(HYG, newline='')):
    if r['proper'] == 'Sol' or not r['mag']: continue
    m = float(r['mag'])
    if m > 6.0 or not r['con']: continue
    dist = float(r['dist']) if r['dist'] else 0
    ly = round(dist * 3.26156) if 0 < dist < 99999 else None
    name = r['proper'] or ''
    stars.append({'ra': round(float(r['ra']) * 15, 3), 'dec': round(float(r['dec']), 3), 'mag': round(m, 2),
                  'bv': round(float(r['ci']), 2) if r['ci'] else None, 'con': r['con'],
                  'name': STAR_PT.get(name, name), 'bayer': bayer(r['bayer']), 'flam': r['flam'] or '',
                  'ly': ly, 'sp': (r['spect'] or '')[:12], 'hip': int(float(r['hip'])) if r['hip'] else None})
stars.sort(key=lambda s: s['mag'])

# ---------- constelações (d3-celestial) ----------
props = {}
for f in L('constellations.json')['features']:
    props.setdefault(f['id'], f['properties'])
lines, bounds = {}, {}
for f in L('constellations.lines.json')['features']:
    lines.setdefault(f['id'], []).extend([[[round(p[0] % 360, 3), round(p[1], 3)] for p in seg] for seg in f['geometry']['coordinates']])
for f in L('constellations.bounds.json')['features']:
    bounds.setdefault(f['id'], []).append([[round(p[0] % 360, 3), round(p[1], 3)] for p in f['geometry']['coordinates'][0][:-1]])
messier = L('messier.json')['features']

ABBR_HYG = {}  # o HYG usa as abreviaturas oficiais de 3 letras (ex.: "UMa"), iguais às do d3-celestial
out_c = []
for cid in sorted(props):
    p = props[cid]; polys = bounds[cid]
    area = sum(area_deg2(pl) for pl in polys)
    decs = [pt[1] for pl in polys for pt in pl]
    dmin, dmax = min(decs), max(decs)
    for pl in polys:
        if has_pole(pl):
            if sum(x[1] for x in pl) > 0: dmax = 90.0
            else: dmin = -90.0
    big = max(polys, key=lambda pl: area_deg2(pl))
    cra, cdec = centre(big)
    lim = 90 - LAT_PT
    pt = 'total' if dmin > -lim else 'parcial' if dmax > -lim else 'nunca'
    hemi = 'N' if dmin > 0 else 'S' if dmax < 0 else 'E'
    mon = best_month(cra)
    cs = [i for i, s in enumerate(stars) if s['con'] == cid]
    ms = [m['id'] for m in messier if any(inside(pl, m['geometry']['coordinates'][0] % 360, m['geometry']['coordinates'][1]) for pl in polys)]
    out_c.append({'id': cid, 'name': PT.get(cid, p['name']), 'la': p['name'], 'gen': p.get('gen', ''), 'rank': int(p.get('rank', 3)),
                  'area': round(area, 1), 'ra': round(cra, 2), 'dec': round(cdec, 2), 'dmin': round(dmin, 1), 'dmax': round(dmax, 1),
                  'hemi': hemi, 'pt': pt, 'month': mon, 'season': ESTACAO[mon],
                  'nstars': len(cs), 'brightest': cs[:1][0] if cs else None, 'messier': ms,
                  'lines': lines.get(cid, []), 'bounds': polys})

# índice compacto das estrelas
S_FIELDS = ['ra', 'dec', 'mag', 'bv', 'con', 'name', 'bayer', 'flam', 'ly', 'sp', 'hip']
dsos = [{'id': m['id'], 'name': DSO_PT.get(m['properties'].get('alt') or '', m['properties'].get('alt') or ''), 'en': m['properties'].get('alt') or '', 'ngc': m['properties'].get('desig', ''),
         'type': TYPE_PT.get(m['properties'].get('type'), 'Objeto de céu profundo'), 'mag': m['properties'].get('mag'),
         'ra': round(m['geometry']['coordinates'][0] % 360, 3), 'dec': round(m['geometry']['coordinates'][1], 3)} for m in messier]
for d in dsos:
    d['con'] = next((c['id'] for c in out_c if d['id'] in c['messier']), None)
out = {'_meta': {
    'source': 'd3-celestial (Olaf Frohn, BSD-3): linhas, fronteiras UAI (J2000), nomes latinos e Messier. HYG Database 4.1 (astronexus, CC BY-SA 4.0): estrelas até à magnitude 6, distâncias e tipos espectrais.',
    'source_urls': ['https://github.com/ofrohn/d3-celestial', 'https://github.com/astronexus/HYG-Database'],
    'license_note': 'Os dados de estrelas derivados do HYG estão sob a licença CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).',
    'epoch': 'J2000', 'mag_limit': 6.0, 'lat_portugal': LAT_PT,
    'computed': 'área (a partir das fronteiras), declinações extremas, visibilidade de Portugal continental, mês em que o centro passa no meridiano às 22 h',
    'star_fields': S_FIELDS},
    'constellations': out_c, 'stars': [[s[k] for k in S_FIELDS] for s in stars], 'messier': dsos}
json.dump(out, open('data/curated/constelacoes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out_c), 'constelações', len(stars), 'estrelas', sum(1 for s in stars if s['ly']), 'com distância', sum(len(c['messier']) for c in out_c), 'Messier atribuídos')
