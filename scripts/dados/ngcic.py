# Gera data/curated/ngcic.json: objetos NGC e IC até à magnitude 12, a partir do d3-celestial (BSD-3; dados de OpenNGC).
# Uso: python3 scripts/dados/ngcic.py <pasta data do pacote d3-celestial>
import json, sys
D = sys.argv[1] if len(sys.argv) > 1 else 'node_modules/d3-celestial/data'
T = {'s': 'Galáxia espiral', 'sd': 'Galáxia espiral', 's0': 'Galáxia lenticular', 'e': 'Galáxia elíptica', 'i': 'Galáxia irregular', 'g': 'Galáxia', 'gg': 'Grupo de galáxias',
     'oc': 'Enxame aberto', 'gc': 'Enxame globular', 'pn': 'Nebulosa planetária', 'bn': 'Nebulosa', 'en': 'Nebulosa de emissão', 'rn': 'Nebulosa de reflexão', 'sfr': 'Região de formação estelar',
     'snr': 'Resto de supernova', 'dn': 'Nebulosa escura', 'pos': 'Grupo de estrelas', 'ast': 'Asterismo', 'ds': 'Estrela dupla', '*': 'Estrela'}
out = []; seen = set()
for f in json.load(open(f'{D}/dsos.14.json'))['features']:
    p = f['properties']; desig = str(p.get('desig') or f['id']).strip()
    ids = [x.strip() for x in desig.split(',')]
    cat = next((x for x in ids if x.startswith('NGC') or x.startswith('IC ')), None)
    if not cat or cat in seen: continue
    try: mag = float(p.get('mag'))
    except (TypeError, ValueError): continue
    if mag > 12 or mag <= 0: continue
    seen.add(cat)
    ra, de = f['geometry']['coordinates']
    m = next((x for x in ids if x.startswith('M ')), '')
    out.append([cat.replace('  ', ' '), round(ra % 360, 3), round(de, 3), round(mag, 1), T.get(p.get('type'), 'Objeto de céu profundo'), p.get('dim') or '', m.replace(' ', '')])
out.sort(key=lambda r: r[3])
json.dump({'_meta': {'source': 'd3-celestial (Olaf Frohn), dados derivados do catálogo OpenNGC; licença BSD-3', 'source_url': 'https://github.com/ofrohn/d3-celestial', 'epoch': 'J2000', 'mag_limit': 12,
           'format': '[designação, ra°, dec°, magnitude, tipo, dimensões em minutos de arco, Messier]'}, 'objects': out}, open('data/curated/ngcic.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'objetos NGC/IC;', sum(1 for r in out if r[0].startswith('IC')), 'IC')
