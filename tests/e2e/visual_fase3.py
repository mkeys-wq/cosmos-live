"""Fase 3 da experiência visual: mapa do tempo, gráficos de observação e previsão, mapa do mar, diagramas educativos,
dia e noite no Planeta Agora e as estações do ano. Verifica que os controlos mudam o resultado, a distinção entre
observação e previsão, e que não há erros de JavaScript, em computador e telemóvel.
Uso: python3 tests/e2e/visual_fase3.py [URL base, por omissão http://localhost:8765/]"""
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/'
falhas = []
def verifica(c, m):
    print(('OK   ' if c else 'FALHA') + ' ' + m)
    if not c: falhas.append(m)

with sync_playwright() as p:
    b = p.chromium.launch(); erros = []
    def page(vp=(1366, 900)):
        pg = b.new_page(viewport={'width': vp[0], 'height': vp[1]}); pg.on('pageerror', lambda e: erros.append(str(e))); return pg
    pg = page()
    pg.goto(BASE + '#atmosfera', wait_until='domcontentloaded'); pg.wait_for_timeout(5000)
    n = pg.eval_on_selector_all('#wxMap .wx-pin', 'e => e.length')
    verifica(n == 10, f'mapa do tempo com as 10 cidades ({n})')
    t0 = pg.inner_text('#wxMap .wx-pin >> nth=0'); pg.click('[data-wxvar="vento"]'); pg.wait_for_timeout(150)
    verifica(pg.inner_text('#wxMap .wx-pin >> nth=0') != t0 and 'km/h' in pg.inner_text('#wxMap .wx-pin >> nth=0'), 'mudar a variável muda os valores do mapa')
    pg.click('[data-wxvar="avisos"]'); pg.wait_for_timeout(150)
    verifica('avisos' in pg.inner_text('#wxNote').lower(), 'variável "avisos" explica o que mostra')
    z0 = pg.evaluate('window.__COSMOS_WX.wxMap.getCenter().lng'); pg.click('[data-wxreg="acores"]'); pg.wait_for_timeout(400)
    verifica(pg.evaluate('window.__COSMOS_WX.wxMap.getCenter().lng') < -20, 'botão "Açores" leva o mapa aos Açores')
    pg.evaluate("document.getElementById('wxCharts').scrollIntoView()"); pg.wait_for_timeout(600)  # os gráficos desenham-se quando ficam visíveis
    verifica(pg.eval_on_selector_all('#wxCharts .dc-svg', 'e => e.length') == 4, 'quatro gráficos da cidade')
    leg = pg.inner_text('#wxCharts .dc-legend >> nth=0').upper()
    verifica('OBSERVAÇÃO' in leg and 'PREVISÃO' in leg, 'gráfico de temperatura distingue observação e previsão')
    c0 = pg.inner_text('#wxChartsCity'); pg.click('#atmCities [data-i="3"]'); pg.wait_for_timeout(300)
    verifica(pg.inner_text('#wxChartsCity') != c0, 'escolher outra cidade muda os gráficos')
    pg.click('[data-wxreg="continente"]'); pg.wait_for_timeout(400)
    pg.click('#wxMap .wx-pin >> nth=1', timeout=5000); pg.wait_for_timeout(300)
    verifica('PORTO' in pg.inner_text('#wxChartsCity').upper(), 'tocar numa cidade do mapa abre os gráficos dela')
    pg.hover('#wxCT svg'); pg.wait_for_timeout(150)
    verifica('°C' in pg.inner_text('#wxCT .dc-tip'), 'passar no gráfico mostra o valor')
    verifica(pg.eval_on_selector_all('#wxCD .wx-days li', 'e => e.length') == 5, 'previsão de 5 dias do IPMA')
    e0 = pg.inner_html('#eduAtm .edu-stage'); pg.click('#eduAtm [data-edu="frentes"]'); pg.wait_for_timeout(100)
    verifica(pg.inner_html('#eduAtm .edu-stage') != e0 and 'DIAGRAMA EDUCATIVO' in pg.inner_text('#eduAtm').upper(), 'diagramas educativos mudam e estão identificados')

    pg.goto(BASE + '#oceanos', wait_until='domcontentloaded'); pg.wait_for_timeout(5000)
    n = pg.eval_on_selector_all('#ocMap .wx-pin', 'e => e.length')
    verifica(n >= 10, f'mapa do mar com os pontos do IPMA ({n})')
    a = pg.inner_text('#ocMap .wx-pin >> nth=0'); pg.click('[data-ocday="2"]'); pg.wait_for_timeout(150)
    verifica('depois de amanhã' in pg.inner_text('#ocMapNote'), 'mudar o dia muda o mapa do mar')
    pg.click('[data-ocvar="corrente"]'); pg.wait_for_timeout(150)
    verifica('m/s' in pg.inner_text('#ocMap .wx-pin >> nth=0') and 'MODELO' in pg.inner_text('#ocMapNote').upper(), 'correntes mostradas e identificadas como modelo')
    pg.evaluate("document.querySelector('#ocMap .wx-pin').click()"); pg.wait_for_timeout(300)
    verifica(pg.eval_on_selector_all('#ocCharts .dc-svg', 'e => e.length') >= 2, 'tocar num ponto mostra os gráficos do mar')
    verifica(pg.query_selector('#eduOc .edu-svg') is not None, 'diagramas do oceano')

    pg.goto(BASE + '#planeta', wait_until='domcontentloaded'); pg.wait_for_timeout(5000)
    verifica('DETALHE MÁXIMO' in pg.inner_text('#pnInfo').upper() and 'FONTE' in pg.inner_text('#pnInfo').upper(), 'camada indica fonte, data e resolução')
    pg.check('#pnNight'); pg.wait_for_timeout(400)
    verifica('a pique' in pg.inner_text('#pnNightNote'), 'dia e noite calculado no mapa')
    s = pg.evaluate("window.__COSMOS_EARTH.subsolar(new Date('2026-06-21T12:00:00Z'))")
    verifica(abs(s['lat'] - 23.44) < 0.1 and abs(s['lon']) < 2, f'ponto subsolar no solstício de junho ao meio-dia UTC ({s["lat"]:.2f}, {s["lon"]:.2f})')
    pg.evaluate("document.getElementById('seasons').scrollIntoView()"); pg.wait_for_timeout(400)
    m0 = pg.inner_text('#seasMetrics'); pg.click('[data-seas="1"]'); pg.wait_for_timeout(150)
    m1 = pg.inner_text('#seasMetrics')
    verifica(m1 != m0 and '14 h 5' in m1, 'estações: no solstício de junho o dia em Lisboa tem quase 15 h')
    pg.click('[data-seas="3"]'); pg.wait_for_timeout(150)
    verifica('9 h 2' in pg.inner_text('#seasMetrics'), 'estações: no solstício de dezembro tem cerca de 9 h 27 min')

    m = page((390, 844))
    for h in ['#atmosfera', '#oceanos', '#planeta']:
        m.goto(BASE + h, wait_until='domcontentloaded'); m.wait_for_timeout(4000)
        verifica(m.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'telemóvel: sem deslocamento horizontal em {h}')
    verifica(not erros, f'sem erros de JavaScript ({erros[:2]})')
    b.close()

print('\n' + ('TUDO OK' if not falhas else f'{len(falhas)} FALHA(S)'))
sys.exit(1 if falhas else 0)
