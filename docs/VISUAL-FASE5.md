# COSMOS · Experiência visual — Fase 5

Ramo `feat/visual-fase5`. Âmbito da fase: responsividade, desempenho, acessibilidade, testes e validação visual de todas as secções.

## Medição inicial (estado publicado, 15/12/2026)

- **Página inicial:** carregava 2,1 MB, metade em dados JSON.
  - **Clima espacial:** o ficheiro tinha 789 KB, quase tudo a grelha das auroras, que só o monitor solar usa.
  - **Formato dos dados:** os ficheiros de dados eram gravados com indentação (cerca de 40 % maiores).
  - **JavaScript:** todo o código era carregado em todas as páginas, mesmo o das secções que não estavam abertas.
- **Lighthouse (telemóvel simulado):** LCP de 13 a 17 s e acessibilidade de 99 a 100.
- **Responsividade, axe e foco:** sem deslocamento horizontal em nenhuma das 14 rotas nos três tamanhos; axe WCAG A/AA com 0 violações. Faltava verificar os tamanhos dos controlos e o foco, o que motivou as correções.

## Correções

| Área | Alteração | Efeito |
|---|---|---|
| Dados | Ficheiros de `data/` gravados em JSON compacto (`scripts/lib/feed.mjs`) | 3,2 MB → 2,1 MB no total |
| Dados | Grelha das auroras num ficheiro próprio, `data/aurora.json`, lido só pelo monitor solar | Clima espacial: 789 KB → 21 KB na página inicial |
| JavaScript | Os módulos visuais de cada secção (Sistema Solar, missões, tempo e mar, Planeta Terra, Academia, Almanaque, Comunidade, gráficos) só são descarregados quando a secção é aberta | Cerca de 200 KB menos de código a analisar ao abrir o site |
| JavaScript | Comparação, calendário lunar, eclipses, aproximações e gráficos do tempo só são calculados quando chegam perto do ecrã | Menos bloqueio ao abrir o Sistema Solar e a Atmosfera |
| Tipos de letra | Pré-carregamento das duas letras do título e do texto | O título aparece mais cedo |
| Toque | Seletores, campos e ligações isoladas com pelo menos 24 × 24 px (WCAG 2.2, 2.5.8); botões de 40 px no telemóvel | Mais fáceis de tocar |
| Leitura | Etiquetas em letra mono com pelo menos 0,68 rem (cerca de 11 px) | Legíveis no telemóvel |
| Telemóvel | Métricas em duas colunas, títulos de secção sem espaço em excesso, nomes das estações do ano dentro do desenho | Sem cortes nem vazios |
| Acessibilidade | Valores de estações com observação antiga: deixam de ficar esbatidos e passam a ter contorno tracejado; a legenda explica o tracejado | Contraste de 3,0–3,9:1 → acima de 4,5:1 |
| Teclado | Menu principal: a transição passa a abranger só cor, contorno e fundo, e já não o indicador de foco | O foco aparece de imediato |
| Estados | Blocos que só são calculados quando ficam visíveis dizem isso mesmo, e não "A carregar" | Nenhum bloco parece preso a carregar |
| Acessibilidade | Título de secção em falta antes dos avisos do IPMA (ordem dos títulos) | Lighthouse acessibilidade 99 → 100 na Atmosfera |

## Resultados (Lighthouse, telemóvel simulado, servidor local sem compressão)

| Página | Peso antes → depois | LCP antes → depois | Desempenho antes → depois | Acessibilidade |
|---|---|---|---|---|
| Início | 2143 → 1135 KiB | 13,4 → 8,1 s | 65 → 68 | 100 |
| Constelações | 2554 → 1545 KiB | 15,8 → 10,2 s | 60 → 59 | 100 |
| Sistema Solar | 2487 → 1309 KiB | 15,5 → 9,1 s | 49 → 59 | 100 |
| Atmosfera | 2683 → 1513 KiB | 16,6 → 10,6 s | 40 → 67 | 99 → 100 |
| Academia | 2158 → 1191 KiB | 13,7 → 8,7 s | 66 → 58 | 100 |

O peso e o LCP descem em todas as páginas. A nota de desempenho varia de corrida para corrida (o tempo de bloqueio no CPU simulado lento oscila entre 150 e 450 ms) e não é uma medida fiável por si só. No site publicado os ficheiros são servidos comprimidos, por isso os pesos reais são bastante menores do que os desta tabela.

## Validação de todas as secções

Novo teste no CI, `tests/e2e/validacao_total.py`. Percorre as 14 rotas a 390, 768 e 1366 px e verifica:
- ausência de deslocamento horizontal;
- ausência de erros de JavaScript;
- controlos com pelo menos 24 px;
- axe WCAG A/AA sem violações (em computador);
- foco visível nos 40 primeiros elementos navegáveis por teclado;
- animações paradas com "reduzir movimento".

Resultado: **tudo OK**. Também passam:
- `npm test` (37/37);
- as suites das fases 1 a 4 (os testes das fases 2 e 3 deslocam a página até aos blocos que agora se calculam quando ficam visíveis);
- recuperação, pesquisa, funcionalidades e resiliência;
- a auditoria de navegação (4873 ligações, 0 falhas).

Capturas: `docs/capturas/fase5/telemovel-antes.jpg` e `telemovel-depois.jpg` (12 secções a 390 px).

## Por resolver

- **LCP no telemóvel lento simulado (8–11 s):** ainda alto. O HTML da aplicação tem 220 KB e há 6 folhas de estilo que bloqueiam a primeira pintura. O passo seguinte seria dividir o `index.html` por secções ou incluir só o CSS crítico, mas isso é uma reestruturação maior que fica para outra fase.
- **Mapa do mar no telemóvel:** com todos os pontos visíveis, os marcadores sobrepõem-se. Os botões "Continente", "Madeira" e "Açores" e o zoom resolvem.
- **Linha do tempo do Almanaque:** no telemóvel desliza na horizontal, com letra pequena.
