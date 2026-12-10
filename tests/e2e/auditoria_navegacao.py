#!/usr/bin/env python3
"""Auditoria de navegação do COSMOS.

Percorre todas as rotas, inventaria cada elemento interativo e testa-o:
- ligações internas (#rota[/sub/idx]): a rota existe e abre a página certa;
- ligações externas: têm URL absoluta https, abrem em nova janela com rel=noopener
  (a disponibilidade só é verificada com --externos, porque precisa de rede);
- botões e cartões: clicar produz uma mudança visível (rota, diálogo, aria-pressed, DOM); separadores já selecionados contam como opção escolhida;
- elementos com aspeto clicável (cursor:pointer) sem ação definida;
- acessibilidade por teclado (focável) e erros de JavaScript.

Uso: python3 tests/e2e/auditoria_navegacao.py [URL_BASE] [--externos]
Gera docs/auditoria/navegacao.json e docs/auditoria/navegacao.md. Sai com código 1 se houver falhas.
"""
import json, sys, re, datetime, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://localhost:8765/')
CHECK_EXT = '--externos' in sys.argv
OUT = Path(__file__).resolve().parents[2] / 'docs' / 'auditoria'

COLLECT = r"""
(route) => {
  const pid = route.split('/')[0];
  const roots = route === '__nav__' ? [...document.querySelectorAll('body > nav, body > footer')] : [document.getElementById('page-' + pid)];
  const out = [];
  const seen = new Set();
  const counts = {};
  const visible = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const path = el => { const p = []; for (let e = el; e && e !== document.body && p.length < 5; e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.id) { s += '#' + e.id; p.unshift(s); break; } const c = [...(e.classList || [])].slice(0, 2).join('.'); if (c) s += '.' + c; p.unshift(s); } return p.join(' > '); };
  for (const root of roots) {
    if (!root) continue;
    const cand = root.querySelectorAll('a, button, [role=button], [onclick], [data-route], [data-report], summary, input, select, textarea, [tabindex], *');
    for (const el of cand) {
      if (seen.has(el)) continue;
      const tag = el.tagName.toLowerCase();
      const pointer = getComputedStyle(el).cursor === 'pointer';
      const interactive = ['a', 'button', 'summary', 'input', 'select', 'textarea'].includes(tag) || el.hasAttribute('onclick') || el.hasAttribute('data-route') || el.getAttribute('role') === 'button' || el.hasAttribute('data-report');
      if (!interactive && !pointer) continue;
      // um elemento com cursor:pointer dentro de outro interativo herda a ação do pai
      if (!interactive && el.parentElement && el.parentElement.closest('a, button, [onclick], [data-route], [role=button], label, [data-report]')) continue;
      if (!interactive && tag === 'label') continue;
      seen.add(el);
      // identificador estável (caminho + texto), para não trocar de elemento quando a vista é redesenhada
      const txt = (el.getAttribute('aria-label') || el.innerText || el.value || '').trim().slice(0, 60);
      let hsh = 5381; for (const ch of path(el) + '|' + tag + '|' + txt) hsh = ((hsh * 33) ^ ch.charCodeAt(0)) >>> 0;
      const base = route + ':' + hsh.toString(36); counts[base] = (counts[base] || 0) + 1;
      const i = base + ':' + counts[base];
      el.setAttribute('data-audit-id', i);
      out.push({
        id: i, route, tag, path: path(el),
        text: (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('placeholder') || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 70),
        href: el.getAttribute('href'), target: el.getAttribute('target'), rel: el.getAttribute('rel'),
        dataRoute: el.getAttribute('data-route'), onclick: el.getAttribute('onclick'), type: el.getAttribute('type'),
        role: el.getAttribute('role'), pressed: el.getAttribute('aria-pressed'), interactive, pointer, visible: visible(el),
        // separadores com "roving tabindex": basta um separador do grupo estar no foco sequencial (setas mudam entre eles)
        focusable: (el.tabIndex >= 0 || (el.getAttribute('role') === 'tab' && !!el.closest('[role=tablist]')?.querySelector('[role=tab][tabindex="0"]'))) && !el.disabled,
        selected: el.getAttribute('aria-selected'),
      });
    }
  }
  return out;
}
"""

def snapshot(pg):
    return pg.evaluate("""() => ({ hash: location.hash, dlg: [...document.querySelectorAll('dialog')].some(d => d.open),
      pressed: [...document.querySelectorAll('[aria-pressed]')].map(e => e.getAttribute('aria-pressed')).join(''),
      expanded: [...document.querySelectorAll('[aria-expanded]')].map(e => e.getAttribute('aria-expanded')).join(''),
      live: [...document.querySelectorAll('[aria-live]')].map(e => e.textContent).join('|'), html: document.querySelector('main').innerHTML.length, scroll: Math.round(scrollY), toast: document.getElementById('shareToast')?.textContent + '|' + document.getElementById('shareToast')?.className })""")

def main():
    routes_js = None
    report = {'gerado': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'base': BASE, 'elementos': [], 'erros_js': [], 'rotas': []}
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1366, 'height': 900}, accept_downloads=True)
        downloads = []
        pg.on('download', lambda d: downloads.append(d.suggested_filename))
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: d.dismiss())
        pg.goto(BASE); pg.wait_for_timeout(2500)
        routes = pg.evaluate("typeof routes !== 'undefined' ? routes : []")
        cal_keys = pg.evaluate("(window.__COSMOS?.events?.categories || []).map(c => [c.key, c.events.length])")
        report['rotas'] = routes
        valid_hash = set(routes) | {''}

        def hash_ok(h):
            parts = [x for x in h.lstrip('#').split('/') if x]
            if not parts: return True, 'home'
            if parts[0] not in routes:
                # âncora dentro da página (id existente)
                return pg.evaluate("(id) => !!document.getElementById(id)", parts[0]), 'âncora'
            if parts[0] == 'calendario' and len(parts) >= 2:
                cat = dict(cal_keys).get(parts[1])
                if cat is None: return False, 'categoria inexistente'
                if len(parts) >= 3 and not (parts[2].isdigit() and int(parts[2]) < cat): return False, 'evento inexistente'
            return True, parts[0]

        subroutes = []
        for k, n in cal_keys:
            subroutes.append(f'calendario/{k}')
            subroutes += [f'calendario/{k}/{i}' for i in range(min(n, 2))]
        report['subrotas'] = subroutes
        for route in ['__nav__'] + routes + subroutes:
            if route != '__nav__':
                pg.evaluate("(r) => { location.hash = r; }", route); pg.wait_for_timeout(700)
                shown = pg.evaluate("(r) => !document.getElementById('page-' + r.split('/')[0])?.hidden", route)
                report['rotas_estado'] = report.get('rotas_estado', {}); report['rotas_estado'][route] = shown
            items = pg.evaluate(COLLECT, route)
            for it in items:
                res = {'estado': 'ok', 'erro': None, 'destino': None}
                h = it['href']
                if it['tag'] == 'a' and it['role'] == 'button':
                    pass  # ligação que funciona como botão (ex.: controlos do mapa): testada pelo clique
                elif it['tag'] == 'a':
                    if h is None and not it['dataRoute'] and not it['onclick']:
                        res.update(estado='falha', erro='ligação sem href nem ação')
                    elif h is not None and h.strip() in ('', '#'):
                        res.update(estado='falha', erro=f'href vazio ou "{h}"')
                    elif h and h.startswith('#'):
                        ok, dest = hash_ok(h); res['destino'] = h
                        if not ok: res.update(estado='falha', erro=f'destino interno inexistente ({dest})')
                    elif h and re.match(r'^https?://', h):
                        res['destino'] = h; res['externo'] = True
                        if not h.startswith('https://'): res.update(estado='aviso', erro='ligação externa sem https')
                        elif it['target'] == '_blank' and 'noopener' not in (it['rel'] or ''): res.update(estado='aviso', erro='target=_blank sem rel=noopener')
                    elif h and h.startswith(('mailto:', 'tel:')):
                        res['destino'] = h
                    elif h:
                        res['destino'] = h  # ficheiro relativo (admin.html, etc.)
                if it['tag'] in ('button',) or it['role'] == 'button' or (not it['interactive'] and it['pointer']) or (it['tag'] == 'a' and not h and it['dataRoute']):
                    if it['visible'] and (it.get('pressed') == 'true' or it.get('selected') == 'true'):
                        res['destino'] = 'opção já selecionada'
                    elif it['visible'] and it['type'] != 'submit' and res['estado'] == 'ok':
                        before = snapshot(pg); n_dl = len(downloads)
                        try:
                            pg.click(f'[data-audit-id="{it["id"]}"]', timeout=2500)
                            pg.wait_for_timeout(350)
                            after = snapshot(pg)
                            if len(downloads) > n_dl:
                                res['destino'] = f'descarrega {downloads[-1]}'
                            elif after == before:
                                res.update(estado='falha', erro='clicar não produz qualquer mudança')
                            else:
                                res['destino'] = res['destino'] or ('diálogo' if after['dlg'] and not before['dlg'] else 'atualiza a página')
                        except Exception as e:
                            res.update(estado='aviso', erro=f'não foi possível clicar: {str(e)[:80]}')
                        # repor o estado: fechar diálogos e voltar à rota
                        pg.evaluate("() => document.querySelectorAll('dialog[open]').forEach(d => d.close())")
                        if route != '__nav__':
                            pg.evaluate("(r) => { if (location.hash.slice(1) !== r) location.hash = r; }", route); pg.wait_for_timeout(500)
                            pg.evaluate(COLLECT, route)  # volta a marcar os elementos se a vista foi redesenhada
                    elif not it['visible']:
                        res.update(estado='não visível')
                if not it['interactive'] and it['pointer'] and res['estado'] == 'ok' and res['destino'] is None:
                    res.update(estado='falha', erro='aspeto clicável (cursor:pointer) sem ação')
                if it['interactive'] and it['visible'] and not it['focusable'] and it['tag'] != 'label':
                    res.update(estado='falha' if res['estado'] == 'ok' else res['estado'], erro=(res['erro'] or '') + ' · não acessível por teclado')
                it.update(res)
                report['elementos'].append(it)
        if CHECK_EXT:
            urls = sorted({e['destino'] for e in report['elementos'] if e.get('externo')})
            for u in urls:
                try:
                    req = urllib.request.Request(u, method='HEAD', headers={'User-Agent': 'COSMOS-auditoria/1.0'})
                    code = urllib.request.urlopen(req, timeout=15).status
                except Exception as e:
                    code = getattr(e, 'code', None) or str(e)[:60]
                for e in report['elementos']:
                    if e.get('destino') == u:
                        e['http'] = code
                        if not (isinstance(code, int) and code < 400) and code not in (403, 405): e.update(estado='aviso', erro=f'ligação externa indisponível ({code})')
        report['erros_js'] = errs
        b.close()

    els = report['elementos']
    resumo = {
        'total': len(els),
        'ok': sum(e['estado'] == 'ok' for e in els),
        'falhas': sum(e['estado'] == 'falha' for e in els),
        'avisos': sum(e['estado'] == 'aviso' for e in els),
        'nao_visiveis': sum(e['estado'] == 'não visível' for e in els),
        'internas': sum(1 for e in els if (e.get('href') or '').startswith('#')),
        'externas': sum(1 for e in els if e.get('externo')),
        'externas_verificadas': CHECK_EXT,
        'rotas': len(report['rotas']),
        'rotas_inacessiveis': [r for r, v in report.get('rotas_estado', {}).items() if not v],
        'erros_js': len(report['erros_js']),
    }
    report['resumo'] = resumo
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'navegacao.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    lines = [f"# Auditoria de navegação · {report['gerado']}", '', f"Base: {BASE}", '',
             '| Indicador | Valor |', '| --- | --- |'] + [f'| {k} | {v} |' for k, v in resumo.items()] + ['',
             '## Falhas e avisos', '', '| Elemento | Página | Texto | Problema |', '| --- | --- | --- | --- |']
    for e in els:
        if e['estado'] in ('falha', 'aviso'):
            lines.append(f"| `{e['path'][:60]}` | {e['route']} | {e['text'][:40]} | {e['estado']}: {e['erro']} |")
    if report['erros_js']:
        lines += ['', '## Erros de JavaScript', ''] + [f'- {x[:200]}' for x in report['erros_js']]
    (OUT / 'navegacao.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(json.dumps(resumo, ensure_ascii=False))
    for e in els:
        if e['estado'] in ('falha', 'aviso'):
            print(f"  [{e['estado']}] {e['route']:14} {e['tag']:6} {e['text'][:38]:38} → {e['erro']}")
    for x in report['erros_js']: print('  [js]', x[:160])
    sys.exit(1 if resumo['falhas'] or resumo['erros_js'] or resumo['rotas_inacessiveis'] else 0)

if __name__ == '__main__':
    main()
