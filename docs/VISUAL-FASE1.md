# COSMOS · Experiência visual — Fase 1

Ramo `feat/visual-fase1`. Âmbito da fase: sistema visual, página inicial, constelações e mapa celeste.

## Secções transformadas

| Secção | O que mudou |
|---|---|
| **Universo → Constelações** (nova, `#constelacoes`) | Cabeçalho com a carta do céu de agora; "Que constelações consigo ver esta noite?"; catálogo das 88 com mini-cartas; carta interativa de cada constelação (`#constelacoes/Ori`). |
| **Mapa do céu** (`#observar`) | Fronteiras oficiais das constelações; zoom (botões, Ctrl + roda) e deslocação; painel do objeto com constelação, distância, tipo espectral, melhor época e imagem real da NASA para nebulosas, galáxias e enxames. |
| **Página inicial** | Novo bloco "O céu agora": carta circular calculada para o local do visitante e as constelações bem visíveis, com ligação para cada uma. |
| **Universo** | Subnavegação Sistema Solar · Constelações · Universo profundo · Exoplanetas. |
| **Pesquisa** | As 88 constelações entram no índice (por nome português, latino, abreviatura, estrelas com nome e objetos Messier). |

## Visualizações e interações (todas calculadas a partir de dados reais)

- **Carta circular do céu** (`skyDiskSVG`): estrelas até à magnitude 4,6, linhas das 88 figuras, nomes, horizonte e pontos cardeais, para o local, a data e a hora; constelações bem visíveis em destaque.
- **"Esta noite"**: altura e direção do centro de cada constelação, grupos *bem visíveis* (acima de 20°), *a nascer*, *a pôr-se* e *não visíveis*. Mostra também a melhor hora da noite, a hora a que cada constelação se põe, se é circumpolar e as estrelas mais brilhantes acima de 10°. Controlos: agora, −1 h, +1 h, +1 dia, data e hora livres, e local (o mesmo do planeador de observação).
- **Catálogo**: pesquisa por constelação ou estrela ("Vega" → Lira), filtros por hemisfério, estação, visibilidade em Portugal e ordenação por nome, área, brilho ou mês.
- **Carta de cada constelação** (projeção estereográfica, norte em cima e este à esquerda):
  - estrelas até à magnitude 6, com tamanho pelo brilho e cor pelo índice B−V;
  - linhas da figura, fronteira oficial, grelha equatorial, estrelas vizinhas, letras de Bayer, nomes próprios e objetos Messier;
  - zoom, deslocação e seleção por clique ou toque;
  - painel da estrela com magnitude, distância, tipo espectral, cor, coordenadas e número HIP;
  - métricas: área com a posição entre as 88, melhor mês, visibilidade em Portugal, estrela mais brilhante e número de estrelas;
  - tabela das 12 estrelas principais e lista de objetos Messier.
- **Imagens**: para objetos Messier e NGC/IC, a primeira imagem da NASA Image and Video Library cujo título ou descrição nomeie o objeto. Mostra-se o título original, o centro da NASA, a data e a ligação para a página com os créditos. Se nada corresponder, diz-se que não há imagem; nunca se mostra uma imagem genérica.

## Dados utilizados

| Dados | Fonte | Licença |
|---|---|---|
| Linhas das figuras, fronteiras UAI (J2000), nomes latinos e genitivos, Messier | d3-celestial (Olaf Frohn) | BSD-3 |
| 5070 estrelas até à magnitude 6, constelação, distância (4965 com paralaxe), tipo espectral, Bayer/Flamsteed, nomes | HYG Database 4.1 (astronexus) | CC BY-SA 4.0 (indicada no site e em `vendor/hyg-LICENSE.txt`) |
| Posições para a data e o local, crepúsculos | Astronomy Engine 2.1.19, no browser | MIT |
| Imagens de céu profundo | NASA Image and Video Library (images.nasa.gov) | NASA; créditos de cada imagem na página de origem |

Valores calculados pelo COSMOS (`scripts/dados/constelacoes.py`, testados em `tests/constelacoes.test.mjs`): área de cada constelação a partir das fronteiras (diferença inferior a 1,5 graus quadrados em relação às áreas oficiais da UAI; o céu inteiro soma 41 252,9 graus quadrados, contra 41 253 oficiais); declinações extremas; visibilidade a partir de Portugal continental; mês em que o centro passa no meridiano às 22 h; objetos Messier atribuídos pela fronteira.

## Ficheiros

Novos: `js/constelacoes.js`, `js/nasa-img.js`, `css/visual.css`, `scripts/dados/constelacoes.py`, `data/curated/constelacoes.json`, `vendor/hyg-LICENSE.txt`, `tests/constelacoes.test.mjs`, `tests/e2e/visual_fase1.py`, `docs/capturas/fase1/*`.
Alterados: `index.html` (página, rota, navegação, bloco da página inicial), `js/ceu.js` (fronteiras, zoom, painel), `js/pesquisa.js`, `scripts/build-pages.mjs` (índice de pesquisa), `scripts/dados/ceu.py` (pode ser importado sem regenerar o ficheiro), `.github/workflows/qualidade.yml`.

## Testes executados

- `npm test`: 33/33 (5 novos sobre os dados das constelações).
- `tests/e2e/visual_fase1.py` (novo, no CI): 20/20. Cobre: catálogo, pesquisa, filtros, alteração da data, abrir constelação, endereço direto, zoom, seleção de estrela, céu da página inicial, zoom e fronteiras do mapa do céu, painel com distância, telemóvel sem deslocamento horizontal e ausência de erros de JS.
- Navegação, pesquisa e modos, funcionalidades, resiliência e recuperação: 0 falhas.
- axe-core (WCAG 2 A/AA): 0 violações em `#constelacoes/Ori`, na página inicial e em `#observar`.

## Por resolver nesta fase

- **Ilustrações mitológicas**: não incluídas, por falta de ilustrações com licença clara. Podem entrar mais tarde com uma fonte de domínio público (por exemplo, as cartas do Uranographia de Bode ou do Urania's Mirror, de 1824), identificadas como ilustrações históricas.
- **Nuvens na ferramenta "esta noite"**: remete para o planeador de observação, que já tem a nebulosidade prevista, em vez de a repetir.
- **Via Láctea no mapa**: os contornos do d3-celestial têm 600 KB e ficaram de fora por desempenho.
- **Imagens da NASA**: escolhidas automaticamente pelo título ou pela descrição. Podem não ser a melhor imagem do objeto, mas são sempre do objeto indicado e mostram a origem.
- **Capturas**: tiradas num ambiente de testes sem acesso à internet, por isso não mostram as imagens externas (imagem do dia, fotografias da NASA).
