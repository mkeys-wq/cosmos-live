"""Teste e2e: pesquisa global, favoritos, histórico, modos de visualização e sub-rotas do calendário.

Uso: python3 tests/e2e/pesquisa_modos.py [URL base, por omissão http://localhost:8765/]
Sai com código 1 se alguma verificação falhar.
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
    pg = b.new_page(viewport={'width': 1366, 'height': 900})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.goto(BASE + '#home')
    pg.wait_for_function('window.__COSMOS && window.__COSMOS.events', timeout=15000)
    verifica(pg.evaluate('__COSMOS_SEARCH.ready()'), 'índice de pesquisa gerado carregado')

    # Pesquisa encontra cada tipo de conteúdo
    casos = {'jupiter': 'planeta', 'eclipse': 'evento', 'perseverance': 'missao', 'iss': None,
             'starlink': 'constelacao', 'mares': None, 'apollo': 'missao', 'europa': 'lua', 'magnitude': 'conceito'}
    for q, tipo in casos.items():
        r = pg.evaluate(f"__COSMOS_SEARCH.search('{q}').map(x => x.type)")
        verifica(len(r) > 0 and (tipo is None or tipo in r[:5]), f'pesquisa "{q}" devolve resultados' + (f' do tipo {tipo}' if tipo else ''))
    verifica(pg.evaluate("__COSMOS_SEARCH.search('marte').some(x => x.title === 'Perseverance')"), 'pesquisa "marte" encontra a missão Perseverance')
    verifica(pg.evaluate("__COSMOS_SEARCH.search('xqzwv').length") == 0, 'pesquisa sem sentido não devolve nada')

    # Atalho de teclado, navegação com setas e abertura de um evento
    pg.keyboard.press('Control+k')
    verifica(pg.is_visible('#searchDialog'), 'Ctrl+K abre a pesquisa')
    pg.keyboard.type('eclipse')
    pg.keyboard.press('ArrowDown')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(600)
    pg.wait_for_load_state()
    verifica('/eventos/' in pg.url and pg.locator('h1').count() == 1, 'Enter abre a página própria do evento')
    pg.go_back()
    pg.wait_for_function('window.__COSMOS && window.__COSMOS.events', timeout=15000)

    # Favoritos e histórico persistem
    pg.keyboard.press('/')
    pg.keyboard.type('Europa Clipper')
    pg.wait_for_timeout(150)
    pg.locator('.search-fav').first.click()
    pg.keyboard.press('Escape')
    pg.reload()
    pg.wait_for_timeout(1200)
    pg.keyboard.press('Control+k')
    lista = pg.inner_text('#searchList')
    verifica('Europa Clipper' in lista and 'FAVORITOS' in lista.upper(), 'favorito guardado aparece depois de recarregar')
    verifica('CONSULTADOS RECENTEMENTE' in lista.upper(), 'histórico de consulta aparece com a pesquisa vazia')
    pg.keyboard.press('Escape')

    # Sub-rotas do calendário (regressão: cartões não abriam)
    for key in ['eclipses', 'meteoros', 'luas', 'missoes', 'estacoes', 'planetas', 'cometas']:
        pg.goto(BASE + '#calendario')
        pg.wait_for_timeout(500)
        pg.locator(f'.cat-tile-{key}').click()
        pg.wait_for_timeout(300)
        verifica(pg.evaluate('location.hash') == f'#calendario/{key}', f'cartão {key} abre a categoria')

    # Modos de visualização
    for modo in ['claro', 'noite', 'escuro']:
        pg.click('#prefsOpen')
        pg.click(f'[data-mode="{modo}"]')
        pg.click('#prefsClose')
        verifica(pg.evaluate('document.documentElement.dataset.theme') == modo, f'modo {modo} aplicado')
    pg.click('#prefsOpen')
    pg.check('#prefMotion')
    pg.click('#prefsClose')
    pg.reload()
    pg.wait_for_timeout(500)
    verifica(pg.evaluate("document.documentElement.classList.contains('reduce-motion')"), '"Reduzir animações" persiste depois de recarregar')

    verifica(not erros, 'sem erros de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    b.close()

print(f'\n{len(falhas)} falha(s)')
sys.exit(1 if falhas else 0)
