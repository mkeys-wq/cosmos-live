"""Fase 5: validação de todas as secções em telemóvel (390 px), tablet (768 px) e computador (1366 px).
Para cada rota: sem deslocamento horizontal, sem erros de JavaScript e controlos com pelo menos 24 × 24 px
(WCAG 2.2, 2.5.8; os links dentro de texto estão isentos). Em computador: axe-core WCAG 2 A/AA sem violações.
Também: foco visível ao navegar por teclado e animações paradas com "reduzir movimento".
Uso: python3 tests/e2e/validacao_total.py [URL base] [caminho do axe.min.js]"""
import sys, os
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/'
AXE = sys.argv[2] if len(sys.argv) > 2 else '/tmp/axe/node_modules/axe-core/axe.min.js'
ROTAS = ['home', 'controlo', 'calendario', 'satelites', 'missoes', 'sistema-solar', 'constelacoes', 'observar', 'atmosfera', 'oceanos', 'planeta', 'academia', 'comunidade', 'fontes']
falhas = []
def verifica(c, m):
    if not c: print('FALHA ' + m); falhas.append(m)

ALVOS = """() => {
  const sec = document.getElementById('page-' + (location.hash.slice(1).split('/')[0] || 'home'));
  const vis = (e) => { const s = getComputedStyle(e); return e.offsetParent && s.visibility !== 'hidden' && s.display !== 'none'; };
  return [...sec.querySelectorAll('.ss-sec button, .ss-sec select, .ss-sec input, .ss-sec [role=tab], .vis-hero button, .ax-tab, .home-link')]
    .filter((e) => vis(e) && !e.closest('p, li p, figcaption, .sky-note, svg, .leaflet-control-attribution, .obs-hp, .sr-only') && e.type !== 'hidden')
    .map((e) => { const r = e.getBoundingClientRect(); const lab = e.closest('label'); const lr = lab ? lab.getBoundingClientRect() : r; return { t: (e.textContent || e.value || e.id || e.tagName).trim().slice(0, 30), w: Math.max(r.width, lr.width), h: Math.max(r.height, lr.height) }; })
    .filter((x) => x.w > 0 && (x.w < 24 || x.h < 24));
}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    axe = open(AXE).read() if os.path.exists(AXE) else None
    for vw, vh in [(390, 844), (768, 1024), (1366, 900)]:
        pg = b.new_page(viewport={'width': vw, 'height': vh}); erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)[:150]))
        for r in ROTAS:
            pg.goto(f'{BASE}#{r}', wait_until='domcontentloaded'); pg.wait_for_timeout(3000)
            sw = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
            verifica(sw <= 0, f'{vw}px #{r}: deslocamento horizontal de {sw}px')
            peq = pg.evaluate(ALVOS)
            verifica(not peq, f'{vw}px #{r}: controlos menores que 24 px: {peq[:3]}')
            if vw == 1366 and axe:
                pg.add_script_tag(content=axe)
                v = pg.evaluate("axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }).then(r => r.violations.map(v => v.id + ' (' + v.nodes.length + ')'))")
                verifica(not v, f'axe #{r}: {v}')
        verifica(not erros, f'{vw}px: erros de JavaScript {erros[:2]}')
        pg.close()
    # teclado: o foco é sempre visível
    pg = b.new_page(viewport={'width': 1366, 'height': 900}); pg.goto(BASE + '#home'); pg.wait_for_timeout(2500)
    sem = []
    for i in range(40):
        pg.keyboard.press('Tab')
        f = pg.evaluate("""() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e);
          const vis = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' || s.textDecorationLine.includes('underline');
          return vis ? null : (e.tagName + '.' + e.className + ' ' + (e.textContent || '').trim().slice(0, 20)); }""")
        if f: sem.append(f)
    verifica(not sem, f'foco sem indicação visível: {sem[:3]}')
    # reduzir movimento: as animações dos diagramas param
    rm = b.new_page(viewport={'width': 1366, 'height': 900}, reduced_motion='reduce'); rm.goto(BASE + '#atmosfera'); rm.wait_for_timeout(4000)
    an = rm.evaluate("(() => { const e = document.querySelector('.edu-flow'); return e ? getComputedStyle(e).animationName : 'sem diagrama'; })()")
    verifica(an in ('none', 'sem diagrama'), f'"reduzir movimento" não para as animações ({an})')
    b.close()

print('\n' + ('TUDO OK' if not falhas else f'{len(falhas)} FALHA(S)'))
sys.exit(1 if falhas else 0)
