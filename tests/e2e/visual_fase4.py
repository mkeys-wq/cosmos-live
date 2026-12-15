"""Fase 4 da experiência visual: explorações da Academia, Almanaque (céu calculado de cada acontecimento e linha do
tempo) e registos de observação da Comunidade. A API da comunidade é simulada SÓ dentro deste teste (os testes da
própria API estão no repositório cosmos-api, contra uma base de dados real).
Uso: python3 tests/e2e/visual_fase4.py [URL base, por omissão http://localhost:8765/]"""
import sys, json, re
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/'
falhas = []
def verifica(c, m):
    print(('OK   ' if c else 'FALHA') + ' ' + m)
    if not c: falhas.append(m)

DB = {'obs': [{'id': 1, 'object': 'Saturno', 'observed_on': '2026-12-01', 'place': 'Beja', 'equipment': 'telescopio', 'description': 'Os anéis muito abertos.', 'name': 'R.', 'created_at': '2026-12-01T22:00:00Z'}], 'flags': [], 'next': 2}
def api(route):
    req = route.request; url = req.url
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'})
    h = {'Access-Control-Allow-Origin': '*'}
    if url.endswith('/api/observations') and req.method == 'GET':
        return route.fulfill(status=200, headers=h, content_type='application/json', body=json.dumps({'observations': DB['obs']}))
    if url.endswith('/api/observations') and req.method == 'POST':
        b = json.loads(req.post_data or '{}')
        if b.get('consent') is not True: return route.fulfill(status=400, headers=h, content_type='application/json', body='{"error":"consent_required"}')
        if re.search(r'https?://|www\.', b.get('description', '')): return route.fulfill(status=400, headers=h, content_type='application/json', body='{"error":"no_links_or_emails"}')
        o = {**{k: b[k] for k in ['object', 'observed_on', 'place', 'equipment', 'description', 'name']}, 'id': DB['next'], 'created_at': '2026-12-15T10:00:00Z'}; DB['next'] += 1; DB['obs'].insert(0, o)
        return route.fulfill(status=201, headers=h, content_type='application/json', body=json.dumps({'observation': o, 'edit_code': 'c' * 32}))
    m = re.search(r'/api/observations/(\d+)/own$', url)
    if m and req.method == 'DELETE':
        DB['obs'] = [o for o in DB['obs'] if o['id'] != int(m.group(1))]
        return route.fulfill(status=200 if req.headers.get('x-edit-code') == 'c' * 32 else 404, headers=h, content_type='application/json', body='{}')
    m = re.search(r'/api/observations/(\d+)/flag$', url)
    if m: DB['flags'].append(json.loads(req.post_data)['reason']); return route.fulfill(status=201, headers=h, content_type='application/json', body='{"hidden":false}')
    route.continue_()

with sync_playwright() as p:
    b = p.chromium.launch(); erros = []
    def page(vp=(1366, 900)):
        pg = b.new_page(viewport={'width': vp[0], 'height': vp[1]}); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.route(re.compile(r'.*/api/observations.*'), api); return pg
    pg = page()
    # ---------- Academia
    pg.goto(BASE + '#academia', wait_until='domcontentloaded'); pg.wait_for_timeout(3500)
    verifica(pg.eval_on_selector_all('#acadVisual [role=tab]', 'e => e.length') == 7, 'sete explorações visuais')
    o0 = pg.inner_text('.ax-out'); pg.fill('.ax-slider input', '-13'); pg.dispatch_event('.ax-slider input', 'input'); pg.wait_for_timeout(100)
    verifica(pg.inner_text('.ax-out') != o0 and 'RAIOS GAMA' in pg.inner_text('.ax-out').upper(), 'espectro: o controlo muda a banda e os valores')
    pg.click('.ax-quiz .ax-opts button[data-i="1"]'); verifica('Certo' in pg.inner_text('.ax-fb'), 'desafio dá resposta e explicação')
    pg.click('[data-ax="estrelas"]'); pg.wait_for_timeout(2500)
    n = pg.eval_on_selector_all('.ax-hr circle[data-i]', 'e => e.length')
    verifica(n > 3000, f'diagrama HR com estrelas reais ({n})')
    pg.click('.ax-hr circle[data-i] >> nth=5', force=True); verifica('magnitude' in pg.inner_text('.ax-pick'), 'tocar numa estrela mostra os dados')
    pg.fill('.ax-slider input', '1'); pg.dispatch_event('.ax-slider input', 'input'); pg.wait_for_timeout(100)
    verifica('supernova' in pg.inner_text('.ax-out'), 'estrela de 10 massas solares termina em supernova')
    pg.click('[data-ax="buracos"]'); pg.wait_for_timeout(300); pg.click('.ax-bh [data-m="4300000"]'); pg.wait_for_timeout(100)
    verifica('UA' in pg.inner_text('.ax-out'), 'buraco negro de Sagitário A*: horizonte em UA')
    pg.click('[data-ax="relatividade"]'); pg.wait_for_timeout(300); pg.fill('.ax-slider input', '0.99'); pg.dispatch_event('.ax-slider input', 'input'); pg.wait_for_timeout(100)
    verifica('7,089' in pg.inner_text('.ax-out'), 'relatividade: γ = 7,089 a 99 % de c')
    pg.click('[data-ax="exoplanetas"]'); pg.wait_for_timeout(2500)
    verifica(pg.eval_on_selector_all('.ax-exo circle[data-i]', 'e => e.length') > 1000, 'exoplanetas reais no gráfico')
    pg.fill('.ax-rp', '11.2'); pg.dispatch_event('.ax-rp', 'input'); pg.wait_for_timeout(100)
    verifica(re.search(r'1,0\d %', pg.inner_text('.ax-out')) is not None, 'trânsito de um Júpiter à frente do Sol tapa cerca de 1 %')
    pg.click('[data-ax="bigbang"]'); pg.wait_for_timeout(300); verifica('km/s' in pg.inner_text('.ax-out'), 'lei de Hubble calculada')
    pg.click('[data-ax="clima"]'); pg.wait_for_timeout(2500); t = pg.inner_text('.ax-stage')
    verifica('ppm' in t or 'ainda não foram recolhidos' in t, 'clima: dados reais ou aviso honesto se ainda não existirem')
    # ---------- Almanaque
    pg.goto(BASE + '#calendario', wait_until='domcontentloaded'); pg.wait_for_timeout(3500)
    verifica(pg.eval_on_selector_all('#almTimeline .alm-dot', 'e => e.length') > 20, 'linha do tempo dos próximos 12 meses')
    pg.goto(BASE + '#calendario/planetas/0', wait_until='domcontentloaded'); pg.wait_for_timeout(2500)
    verifica('O céu de Lisboa' in pg.inner_text('.alm-sky figcaption'), 'acontecimento de planeta mostra o céu de Lisboa calculado')
    pg.goto(BASE + '#calendario/luas/0', wait_until='domcontentloaded'); pg.wait_for_timeout(2000)
    verifica('Lua' in pg.inner_text('.alm-sky figcaption'), 'Lua cheia mostra a posição da Lua')
    # ---------- Comunidade
    pg.goto(BASE + '#comunidade', wait_until='domcontentloaded'); pg.wait_for_timeout(2500)
    verifica('Saturno' in pg.inner_text('#obsList'), 'registos de observação listados')
    pg.fill('#obsObject', 'M45 · Plêiades'); pg.fill('#obsPlace', 'Serra da Estrela'); pg.select_option('#obsEquip', 'binoculos'); pg.fill('#obsText', 'Contei nove estrelas com binóculos, muito bonito.')
    pg.click('#obsForm button[type=submit]'); pg.wait_for_timeout(500)
    verifica('aceitar' in pg.inner_text('#obsMsg'), 'sem consentimento não publica')
    pg.check('#obsConsent'); pg.click('#obsForm button[type=submit]'); pg.wait_for_timeout(800)
    verifica('Publicado' in pg.inner_text('#obsMsg') and 'Plêiades' in pg.inner_text('#obsList'), 'publicar um registo')
    pg.select_option('#obsFilter', 'telescopio'); pg.wait_for_timeout(100)
    verifica('1 de 2' in pg.inner_text('#obsCount'), 'filtro por equipamento')
    pg.select_option('#obsFilter', '')
    pg.click('[data-flag="1"]'); pg.select_option('.obs-reason select', 'spam'); pg.click('[data-send="1"]'); pg.wait_for_timeout(500)
    verifica('denúncia foi registada' in pg.inner_text('#obsList') and DB['flags'] == ['spam'], 'denunciar um registo')
    pg.click('[data-del]'); pg.wait_for_timeout(600)
    verifica('Plêiades' not in pg.inner_text('#obsList'), 'o autor apaga o próprio registo')
    m = page((390, 844))
    for h in ['#academia', '#calendario', '#comunidade']:
        m.goto(BASE + h, wait_until='domcontentloaded'); m.wait_for_timeout(3500)
        verifica(m.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'telemóvel: sem deslocamento horizontal em {h}')
    verifica(not erros, f'sem erros de JavaScript ({erros[:2]})')
    b.close()

print('\n' + ('TUDO OK' if not falhas else f'{len(falhas)} FALHA(S)'))
sys.exit(1 if falhas else 0)
