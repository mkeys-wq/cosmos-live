"""Teste e2e: mapa do céu, vistas do calendário com exportação .ics, passagens de satélites e páginas próprias.

Uso: python3 tests/e2e/funcionalidades.py [URL base, por omissão http://localhost:8765/]
"""
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/'
falhas = []


def verifica(cond, msg):
    print(('OK   ' if cond else 'FALHA') + ' ' + msg)
    if not cond:
        falhas.append(msg)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1366, 'height': 1000}, geolocation={'latitude': 41.15, 'longitude': -8.61}, permissions=['geolocation'], accept_downloads=True)
    pg = ctx.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))

    # Mapa do céu (hora fixa: 11 dez 2026, 22:00 em Lisboa)
    pg.goto(BASE + '#observar')
    pg.wait_for_function('window.__COSMOS_SKY && window.__COSMOS_SKY.state.objs.length > 1000', timeout=20000)
    pg.fill('#skyTime', '2026-12-11T22:00')
    pg.dispatch_event('#skyTime', 'change')
    polar = pg.evaluate("__COSMOS_SKY.state.objs.find(o => o.name === 'Estrela Polar')")
    verifica(polar and abs(polar['alt'] - 38.9) < 1.0 and (polar['az'] < 2 or polar['az'] > 358), 'Estrela Polar à altura da latitude de Lisboa, a norte')
    pg.fill('#skyQ', 'M42')
    pg.click('#skyFind button')
    verifica('Nebulosa de Orion' in pg.inner_text('#skyInfo') and 'Nasce' in pg.inner_text('#skyInfo'), 'pesquisa no mapa mostra M42 com nascer e pôr')
    verifica('Sírio' in pg.inner_text('#skyNow'), 'lista de astros visíveis inclui Sírio')
    pg.select_option('#skyFacing', '0')
    verifica(pg.evaluate('__COSMOS_SKY.state.facing') == 0, 'orientação do mapa muda para norte')

    # Calendário: vistas e exportação
    pg.goto(BASE + '#calendario')
    pg.wait_for_selector('#calViews', timeout=15000)
    for v in ['mes', 'ano', 'lista']:
        pg.click(f'[data-view="{v}"]')
        verifica(pg.is_hidden('#catBento') and len(pg.inner_text('#calOut')) > 50, f'vista {v} mostra acontecimentos')
    pg.click('[data-view="lista"]')
    pg.click('.cal-filters summary')
    with pg.expect_download() as d:
        pg.click('#calExport')
    ics = open(d.value.path(), encoding='utf-8', newline='').read()
    verifica(ics.count('BEGIN:VEVENT') > 3 and 'BEGIN:VALARM' in ics and '\r\n' in ics, 'exportação .ics com vários eventos e lembrete')
    pg.click('.cal-list a >> nth=0')
    verifica(pg.evaluate("/^#calendario\\/[a-z]+\\/\\d+$/.test(location.hash)"), 'evento da lista abre a ficha')

    # Passagens de satélites para a localização do utilizador
    pg.goto(BASE + '#satelites')
    pg.wait_for_selector('#passOut table, #passOut .panel-empty', timeout=20000)
    pg.click('#passGeo')
    pg.wait_for_function("document.getElementById('passLoc').textContent.includes('41,15')", timeout=15000)
    pg.wait_for_timeout(1500)
    verifica('Dia' in pg.inner_text('#passOut') or 'Nenhuma' in pg.inner_text('#passOut'), 'passagens calculadas para a localização escolhida')

    # Páginas próprias
    for path in ['universo/saturno.html', 'missoes/juice.html', 'glossario/index.html', 'eventos/index.html']:
        r = pg.goto(BASE + path)
        verifica(r.status == 200 and pg.locator('h1').count() == 1, f'/{path} abre')
    # Efemérides, arquivo, NGC/IC (COSMOS 2.1)
    pg.goto(BASE + '#observar')
    pg.wait_for_function("document.getElementById('ephOut') && document.getElementById('ephOut').textContent.includes('Próximas fases')", timeout=20000)
    verifica(pg.locator('.eph-day:not(.eph-empty)').count() >= 28, 'calendário lunar com todos os dias do mês')
    pg.wait_for_function('window.__COSMOS_SKY && window.__COSMOS_SKY.state.objs.length > 1000', timeout=20000)
    pg.fill('#skyQ', 'NGC 869')
    pg.click('#skyFind button')
    pg.wait_for_timeout(1500)
    verifica('NGC 869' in pg.inner_text('#skyInfo') and 'Equipamento' in pg.inner_text('#skyInfo'), 'pesquisa NGC no mapa do céu com recomendação de equipamento')
    pg.goto(BASE + '#arquivo')
    pg.wait_for_selector('#archiveTools', timeout=15000)
    pg.click('[data-arcat="Eclipse"]')
    verifica(pg.inner_text('#archiveN').startswith('2 de') or ' de ' in pg.inner_text('#archiveN'), 'filtro do arquivo por categoria')
    pg.fill('#archiveQ', 'zzzz')
    verifica('Nenhuma entrada' in pg.inner_text('#archiveList'), 'pesquisa do arquivo sem resultados mostra estado vazio')
    # Laboratório e astrofotografia
    pg.goto(BASE + 'laboratorio/index.html')
    pg.wait_for_timeout(1200)
    pg.fill('#oAlt', '35800'); pg.fill('#oV', '100'); pg.dispatch_event('#oV', 'input')
    verifica('23 h 56 min' in pg.inner_text('#oOut'), 'órbita geoestacionária com período de 23 h 56 min')
    pg.fill('#oV', '142'); pg.dispatch_event('#oV', 'input')
    verifica('escape' in pg.inner_text('#oOut'), 'acima de 141 % atinge a velocidade de escape')
    pg.fill('#tAng', '90'); pg.dispatch_event('#tAng', 'input')
    verifica('Marés mortas' in pg.inner_text('#tOut'), 'marés mortas com Sol e Lua em ângulo reto')
    pg.goto(BASE + 'astrofotografia/index.html')
    pg.wait_for_timeout(800)
    verifica('9,0 s' in pg.inner_text('#afOut'), 'regra NPF: 24 mm f/2,8 APS-C 6000 px dá 9,0 s')
    # Monitor solar e lançamentos (dados reais do repositório)
    pg.goto(BASE + 'sol/index.html')
    pg.wait_for_selector('.kpi', timeout=15000)
    verifica('Kp agora'.upper() in pg.inner_text('#solOut').upper(), 'monitor solar mostra o Kp')
    pg.goto(BASE + 'lancamentos/index.html')
    pg.wait_for_selector('.lan-card', timeout=15000)
    verifica(pg.locator('.lan-card').count() > 0, 'calendário de lançamentos com cartões')

    verifica(not erros, 'sem erros de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    b.close()

print(f'\n{len(falhas)} falha(s)')
sys.exit(1 if falhas else 0)
