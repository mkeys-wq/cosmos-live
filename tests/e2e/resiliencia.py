"""Teste de resiliência: o site tem de arrancar e preencher os blocos mesmo que TODOS os serviços externos
(tipos de letra, APIs, imagens, mapas) fiquem sem responder. Regressão do problema de dezembro de 2026, em que
a folha de estilos do Google Fonts, quando não respondia, impedia todo o JavaScript de correr.

Uso: python3 tests/e2e/resiliencia.py [URL base, por omissão http://localhost:8765/]
"""
import sys, time
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/'
HOST = BASE.split('/')[2]
falhas = []
def verifica(c, m):
    print(('OK   ' if c else 'FALHA') + ' ' + m)
    if not c: falhas.append(m)

STUCK = r"""() => [...document.querySelectorAll('main *, .page *')].filter(e => e.offsetParent && !e.children.length && /^(A carregar|A preparar|A calcular)/i.test(e.textContent.trim())).map(e => (e.closest('[id]') || {}).id)"""
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1366, 'height': 900})
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.split('/')[2] == HOST else None)  # externos: nunca respondem
    pg = ctx.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    for rota in ['home', 'controlo', 'observar', 'calendario', 'satelites', 'atmosfera', 'comunidade']:
        t0 = time.time()
        pg.goto(BASE + '#' + rota, wait_until='domcontentloaded', timeout=15000)
        verifica(time.time() - t0 < 8, f'#{rota}: página pronta em {time.time() - t0:.1f} s com os serviços externos parados')
        pg.wait_for_timeout(12000)
        presos = [x for x in pg.evaluate(STUCK) if x not in ('testList', 'homeCommunity')]
        verifica(not presos, f'#{rota}: nenhum bloco preso em "A carregar" ao fim de 12 s' + (f' ({", ".join(map(str, presos))})' if presos else ''))
    verifica(pg.evaluate("document.fonts.check('16px \"Space Grotesk\"')"), 'tipos de letra servidos pelo próprio site')
    verifica(not any('googleapis' in s for s in pg.evaluate("[...document.querySelectorAll('link[href]')].map(l => l.href)")), 'sem pedidos ao Google Fonts')
    verifica(not erros, 'sem erros de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    b.close()
print(f'\n{len(falhas)} falha(s)')
sys.exit(1 if falhas else 0)
