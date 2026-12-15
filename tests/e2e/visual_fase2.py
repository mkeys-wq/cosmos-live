"""Fase 2 da experiência visual: explorador do Sistema Solar, comparação, calendário lunar, eclipses,
aproximações de asteroides, trajetórias das sondas, linha temporal e galeria das missões.
Verifica que os controlos mudam o resultado e que não há erros de JavaScript, em computador e telemóvel.
As respostas da NASA Image Library (e, se o ficheiro não existir, as trajetórias) são substituídas por dados
de teste SÓ dentro deste teste, porque o ambiente de testes pode não ter internet.
Uso: python3 tests/e2e/visual_fase2.py [URL base, por omissão http://localhost:8765/]"""
import sys, json, os, re
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/'
falhas = []
def verifica(c, m):
    print(('OK   ' if c else 'FALHA') + ' ' + m)
    if not c: falhas.append(m)

FAKE_IMG = {'collection': {'items': [{'data': [{'nasa_id': f'TESTE{i}', 'title': f'Webb teste {i}', 'description': 'JWST', 'date_created': f'2026-0{i}-01T00:00:00Z', 'center': 'GSFC'}], 'links': [{'rel': 'preview', 'href': f'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2230%22/%3E'}]} for i in range(1, 5)]}}
FAKE_TRAJ = {'probes': [{'key': 'voyager1', 'name': 'Voyager 1', 'mission': 'voyager-1', 'partial': False, 'past': [['1977-09-08', 1.0, 0.0, 0.0], ['2000-01-01', 60.0, 70.0, 20.0], ['2026-12-01', 100.0, 130.0, 60.0]], 'future': []}]}

with sync_playwright() as p:
    b = p.chromium.launch()
    def page(vp=(1366, 900)):
        pg = b.new_page(viewport={'width': vp[0], 'height': vp[1]})
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.route('https://images-api.nasa.gov/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(FAKE_IMG)))
        if not os.path.exists('data/trajectories.json'):
            pg.route('**/data/trajectories.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(FAKE_TRAJ)))
        return pg
    erros = []
    pg = page()
    pg.goto(BASE + '#sistema-solar', wait_until='domcontentloaded'); pg.wait_for_timeout(4500)
    panel = lambda: pg.inner_text('#orxMain .orx-panel')
    verifica('Terra' in panel() and 'UA' in panel(), 'explorador abre com a Terra selecionada e a distância ao Sol')
    d0 = panel(); pg.fill('#orxMain .orx-date', '2027-06-21'); pg.dispatch_event('#orxMain .orx-date', 'change'); pg.wait_for_timeout(200)
    verifica(panel() != d0 and '21/06/2027' in panel(), 'mudar a data recalcula a posição')
    s0 = pg.inner_text('#orxMain .orx-scale'); pg.click('#orxMain [data-ov="sondas"]'); pg.wait_for_timeout(200)
    verifica('comprimidas' in pg.inner_text('#orxMain .orx-scale') and pg.get_attribute('#orxMain [data-ov="sondas"]', 'aria-pressed') == 'true', 'vista das sondas usa escala comprimida e assinala-o')
    t0 = pg.input_value('#orxMain .orx-date'); pg.click('#orxMain .orx-play'); pg.wait_for_timeout(1200); pg.click('#orxMain .orx-play')
    verifica(pg.input_value('#orxMain .orx-date') != t0, 'animar avança a data')
    pg.click('#orxMain [data-ov="interior"]'); pg.click('#orxMain .orx-now'); pg.wait_for_timeout(200)
    # clicar no canvas exatamente onde o explorador desenhou Marte
    h = pg.evaluate("window.CosmosOrrery.main.hits().find(h => h.key === 'marte')")
    box = pg.query_selector('#orxMain canvas').bounding_box()
    pg.mouse.click(box['x'] + h['x'], box['y'] + h['y']); pg.wait_for_timeout(150)
    verifica('Marte' in panel() and 'DISTÂNCIA À TERRA' in panel().upper(), 'clicar num planeta mostra a distância ao Sol e à Terra')
    cols = lambda: pg.eval_on_selector_all('#cmpBodies thead th', 'e => e.length')
    c0 = cols(); pg.check('#cmpBodies input[value="saturno"]'); pg.wait_for_timeout(100)
    verifica(cols() == c0 + 1, 'comparação: juntar um corpo acrescenta uma coluna')
    pg.uncheck('#cmpBodies input[value="terra"]'); pg.wait_for_timeout(100)
    verifica(cols() == c0, 'comparação: tirar um corpo remove a coluna')
    verifica(pg.query_selector('#cmpBodies svg.cmp-svg') is not None, 'comparação desenha os discos à escala')
    for sel in ['#lunarCal', '#eclipseList', '#approachChart']:  # estes blocos calculam-se quando ficam visíveis
        pg.evaluate(f"document.querySelector('{sel}').scrollIntoView()"); pg.wait_for_timeout(700)
    h0 = pg.inner_text('#lunarCal .lc-head h3'); pg.click('#lunarCal [data-lc="1"]'); pg.wait_for_timeout(100)
    verifica(pg.inner_text('#lunarCal .lc-head h3') != h0 and pg.eval_on_selector_all('#lunarCal .lc-grid li:not(.lc-pad)', 'e => e.length') >= 28, 'calendário lunar muda de mês e tem todos os dias')
    verifica(pg.eval_on_selector_all('#lunarCal .lc-q', 'e => e.length') >= 3, 'calendário lunar marca as fases principais')
    verifica(pg.eval_on_selector_all('#eclipseList .ecl-list li', 'e => e.length') == 12, 'seis eclipses da Lua e seis do Sol calculados')
    ecl = pg.inner_text('#eclipseList')
    verifica('2 de agosto de 2027' in ecl, 'eclipse total do Sol de 2 de agosto de 2027 na lista')
    pg.wait_for_timeout(1500)
    n = pg.eval_on_selector_all('#approachChart .ap-dot', 'e => e.length')
    verifica(n > 0, f'gráfico de aproximações de asteroides com {n} pontos')
    if n: pg.click('#approachChart .ap-dot >> nth=0'); verifica('distâncias lunares' in pg.inner_text('#approachChart .ap-info'), 'tocar num asteroide mostra os dados')

    pg.goto(BASE + '#missoes', wait_until='domcontentloaded'); pg.wait_for_timeout(4500)
    verifica(pg.eval_on_selector_all('#misTimeline .tl-cards li', 'e => e.length') >= 5, 'linha temporal com os próximos marcos')
    verifica('Voyager' in pg.inner_text('#orxMissions .orx-panel'), 'mapa das sondas abre na Voyager 1 com a trajetória do JPL')
    pg.evaluate("document.getElementById('galTabs').scrollIntoView()"); pg.wait_for_timeout(2500)
    verifica(pg.eval_on_selector_all('#galTabs [role=tab]', 'e => e.length') == 10, 'galeria com dez missões')
    verifica(pg.eval_on_selector_all('#galGrid .gal-item', 'e => e.length') > 0, 'galeria mostra imagens')
    pg.click('#galGrid .gal-item >> nth=0'); pg.wait_for_timeout(300)
    verifica(pg.is_visible('dialog.lb') and 'créditos e original' in pg.inner_text('dialog.lb figcaption'), 'galeria abre a imagem ampliada com créditos')
    cap = pg.inner_text('dialog.lb figcaption'); pg.click('dialog.lb .lb-next'); pg.wait_for_timeout(100)
    verifica(pg.inner_text('dialog.lb figcaption') != cap, 'navegar para a imagem seguinte')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    verifica(not pg.is_visible('dialog.lb'), 'Esc fecha a imagem ampliada')
    pg.click('#galTabs [data-g="hubble"]'); pg.wait_for_timeout(500)
    verifica(pg.get_attribute('#galTabs [data-g="hubble"]', 'aria-selected') == 'true', 'mudar de missão na galeria')

    m = page((390, 844))
    for h in ['#sistema-solar', '#missoes']:
        m.goto(BASE + h, wait_until='domcontentloaded'); m.wait_for_timeout(4000)
        verifica(m.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'telemóvel: sem deslocamento horizontal em {h}')
    verifica(not erros, f'sem erros de JavaScript ({erros[:2]})')
    b.close()

print('\n' + ('TUDO OK' if not falhas else f'{len(falhas)} FALHA(S)'))
sys.exit(1 if falhas else 0)
