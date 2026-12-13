"""Fase 1 da experiência visual: constelações, carta do céu na página inicial e extensões do mapa do céu.
Verifica que os controlos têm efeito real e que não há erros de JavaScript, em computador e telemóvel.
Uso: python3 tests/e2e/visual_fase1.py [URL base, por omissão http://localhost:8765/]"""
import sys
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
    pg.goto(BASE + '#constelacoes', wait_until='domcontentloaded'); pg.wait_for_timeout(5000)
    n = lambda: pg.eval_on_selector_all('#cxGrid .cx-card', 'e => e.length')
    verifica(n() == 88, f'catálogo com as 88 constelações ({n()})')
    t = pg.inner_text('#cxTonight')
    verifica('Bem visíveis agora' in t or 'BEM VISÍVEIS AGORA' in t.upper(), '"esta noite" mostra grupos de visibilidade')
    verifica(pg.eval_on_selector_all('#cxTonight .cx-list li .cx-open', 'e => e.length') > 5, 'lista de constelações visíveis preenchida')
    pg.fill('#cxQ', 'Vega'); pg.wait_for_timeout(300)
    verifica(n() == 1 and 'Lira' in pg.inner_text('#cxHint'), 'pesquisa por estrela encontra a constelação (Vega → Lira)')
    pg.fill('#cxQ', ''); pg.select_option('#cxHemi', 'S'); pg.wait_for_timeout(200); s = n()
    pg.select_option('#cxHemi', ''); pg.select_option('#cxSeason', 'inverno'); pg.wait_for_timeout(200); w = n()
    pg.select_option('#cxSeason', ''); pg.select_option('#cxVis', 'nunca'); pg.wait_for_timeout(200); nv = n()
    pg.select_option('#cxVis', '')
    verifica(0 < s < 88 and 0 < w < 88 and 0 < nv < 20, f'filtros mudam o catálogo (sul {s}, inverno {w}, nunca visíveis {nv})')
    antes = pg.inner_text('#cxTonight'); pg.click('[data-cx-step="24"]'); pg.wait_for_timeout(400); pg.click('[data-cx-step="-1"]'); pg.wait_for_timeout(400)
    verifica(pg.inner_text('#cxTonight') != antes, 'mudar a data/hora muda o resultado de "esta noite"')
    pg.click('#cxGrid .cx-open[data-c="Ori"]'); pg.wait_for_timeout(800)
    verifica(pg.evaluate('location.hash') == '#constelacoes/Ori', 'abrir Orion muda o endereço para #constelacoes/Ori')
    verifica('Rigel' in pg.inner_text('#cxPanel'), 'painel abre na estrela mais brilhante (Rigel)')
    verifica('M42' in pg.inner_text('#cxDetail'), 'Orion lista M42 (atribuído pela fronteira)')
    vb = pg.get_attribute('#cxChart', 'viewBox'); pg.click('.cx-zoom [data-z="1.4"]')
    verifica(pg.get_attribute('#cxChart', 'viewBox') != vb, 'zoom da carta muda a vista')
    pg.click('.cx-zoom [data-z="0"]')
    pg.click('.cx-star >> nth=1'); pg.wait_for_timeout(200)
    verifica('anos-luz' in pg.inner_text('#cxPanel'), 'escolher uma estrela mostra a distância')
    pg.goto(BASE + '#constelacoes/Cyg', wait_until='domcontentloaded'); pg.wait_for_timeout(4000)
    verifica(not pg.is_hidden('#cxDetail') and 'Cisne' in pg.inner_text('#cxDetail'), 'endereço direto #constelacoes/Cyg abre o Cisne')

    pg.goto(BASE + '#home', wait_until='domcontentloaded'); pg.wait_for_timeout(2500)
    pg.evaluate("document.getElementById('homeSkyNow').scrollIntoView()"); pg.wait_for_timeout(3000)
    verifica(pg.query_selector('#homeSkyNow svg.sky-disk') is not None, 'página inicial desenha o céu de agora')
    verifica(pg.eval_on_selector_all('#homeSkyNow .home-sky-chips a', 'e => e.length') > 0, 'página inicial lista as constelações visíveis')

    pg.goto(BASE + '#observar', wait_until='domcontentloaded'); pg.wait_for_timeout(4000)
    verifica(pg.is_hidden('[data-sky-zoom="0"]'), 'repor vista escondido sem zoom')
    pg.click('[data-sky-zoom="1.5"]'); pg.wait_for_timeout(200)
    verifica(pg.inner_text('#skyZoomV') == '1,5×' and pg.is_visible('[data-sky-zoom="0"]'), 'zoom do mapa do céu')
    pg.check('#skyBounds'); pg.wait_for_timeout(2500)
    verifica(pg.evaluate('window.__COSMOS_SKY.state.boundSegs.length') > 80, 'fronteiras das constelações desenhadas no mapa do céu')
    pg.fill('#skyQ', 'Vega'); pg.click('#skyFind button[type=submit]'); pg.wait_for_timeout(2500)
    info = pg.inner_text('#skyInfo')
    verifica('anos-luz' in info and 'Lira' in info and 'Melhor ao serão' in info, 'painel do objeto com distância, constelação e melhor época')

    # Arranque quando os dados chegam antes do script (como no site publicado, com cache): atrasa-se o script.
    q = b.new_page(viewport={'width': 1366, 'height': 900}); q.on('pageerror', lambda e: erros.append(str(e)))
    q.route('**/js/constelacoes.js*', lambda r: (q.wait_for_timeout(2500), r.continue_()))
    q.goto(BASE + '#constelacoes/Lyr', wait_until='domcontentloaded'); q.wait_for_timeout(7000)
    verifica(q.eval_on_selector_all('#cxGrid .cx-card', 'e => e.length') == 88 and 'Lira' in q.inner_text('#cxDetail'), 'arranca mesmo que os dados cheguem antes do script')
    q.goto(BASE + '#home', wait_until='domcontentloaded'); q.wait_for_timeout(4000)
    q.evaluate("document.getElementById('homeSkyNow').scrollIntoView()"); q.wait_for_timeout(3000)
    verifica(q.query_selector('#homeSkyNow svg.sky-disk') is not None, 'página inicial desenha o céu mesmo com o script atrasado')
    q.close()

    m = b.new_page(viewport={'width': 390, 'height': 844}); m.on('pageerror', lambda e: erros.append(str(e)))
    m.goto(BASE + '#constelacoes/Sco', wait_until='domcontentloaded'); m.wait_for_timeout(5000)
    verifica(m.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, 'telemóvel: sem deslocamento horizontal em Constelações')
    verifica(not erros, f'sem erros de JavaScript ({erros[:2]})')
    b.close()

print('\n' + ('TUDO OK' if not falhas else f'{len(falhas)} FALHA(S)'))
sys.exit(1 if falhas else 0)
