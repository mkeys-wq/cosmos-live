"""Regressões da missão de recuperação (dezembro de 2026), encontradas no site publicado.

1. Mapa do céu: se o utilizador saía de "Onde observar" antes de o catálogo chegar, a tela ficava com
   largura 0, o desenho rebentava (createRadialGradient com raio negativo) e o mapa ficava para sempre em
   "A preparar o mapa…".
2. Os controlos do mapa têm de mudar o resultado.
3. Planeta Agora: a camada de base por omissão é a que tem a imagem mais recente.
4. Página inicial: "Mar hoje" mostra Lisboa; não há intervalos repetidos ("5–5 s"); nenhum aviso de "sandbox".

Uso: python3 tests/e2e/recuperacao.py [URL base, por omissão http://localhost:8765/]
"""
import sys, re, json
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/'
falhas = []
def verifica(c, m):
    print(('OK   ' if c else 'FALHA') + ' ' + m)
    if not c: falhas.append(m)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1366, 'height': 900})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    # catálogo de estrelas lento, para obrigar a sair da página antes de ele chegar
    def lento(route):
        pg.wait_for_timeout(1500); route.continue_()
    pg.route('**/data/curated/ceu.json', lento)
    pg.goto(BASE + '#home', wait_until='domcontentloaded')
    pg.wait_for_timeout(1500)
    pg.evaluate("location.hash = 'observar'"); pg.wait_for_timeout(200)
    pg.evaluate("location.hash = 'home'"); pg.wait_for_timeout(3500)
    pg.evaluate("location.hash = 'observar'"); pg.wait_for_timeout(2500)
    w = pg.evaluate("document.getElementById('skyCanvas').width")
    txt = pg.inner_text('#skyNow')
    verifica(w > 100, f'mapa do céu com largura {w} depois de sair e voltar')
    verifica('A preparar' not in txt, 'mapa do céu deixou de estar em "A preparar"')
    verifica(not [e for e in erros if 'RadialGradient' in e], 'sem erro de raio negativo no desenho')

    antes = pg.inner_text('#skyNow')
    pg.click('[data-sky-step="180"]') if pg.query_selector('[data-sky-step="180"]') else pg.click('[data-sky-step]')
    pg.wait_for_timeout(400)
    verifica(pg.inner_text('#skyNow') != antes, 'avançar a hora muda a lista de astros visíveis')

    pg.goto(BASE + '#planeta', wait_until='domcontentloaded'); pg.wait_for_timeout(4000)
    gibs = json.loads(open('data/gibs.json').read()) if not BASE.startswith('http') or 'localhost' in BASE else pg.evaluate("fetch('data/gibs.json').then(r=>r.json())")
    bases = [l for l in gibs['layers'] if l['group'] == 'base']
    best = max(bases, key=lambda l: l.get('default_date') or '')['id']
    escolhida = pg.evaluate("document.querySelector('input[name=pnb]:checked')?.value")
    verifica(escolhida == best, f'camada de base por omissão é a mais recente ({escolhida})')

    pg.goto(BASE + '#home', wait_until='domcontentloaded'); pg.wait_for_timeout(4000)
    home = pg.inner_text('#homePT')
    verifica('Mar hoje · Lisboa' in home or 'MAR HOJE · LISBOA' in home.upper(), 'página inicial mostra o mar em Lisboa')
    pg.goto(BASE + '#oceanos', wait_until='domcontentloaded'); pg.wait_for_timeout(4000)
    oc = pg.inner_text('#page-oceanos')
    rep = re.findall(r'(\d+(?:,\d+)?)–\1 ', oc)
    verifica(not rep, f'sem intervalos repetidos no estado do mar {rep[:3]}')
    verifica('sandbox' not in pg.content(), 'nenhum aviso de "sandbox do artifact" no HTML')
    verifica(not erros, f'sem erros de JavaScript ({erros[:2]})')
    b.close()

print('\n' + ('TUDO OK' if not falhas else f'{len(falhas)} FALHA(S)'))
sys.exit(1 if falhas else 0)
