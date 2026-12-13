# COSMOS · Experiência visual — Fase 2

Ramo `feat/visual-fase2`. Âmbito da fase: Sistema Solar, galerias de imagens e missões espaciais.

## Secções transformadas

| Secção | Antes | Depois |
|---|---|---|
| **Sistema Solar** | Orrery animado por CSS, sem escala nem posições reais ("simulação ilustrativa") e uma faixa de texto com períodos e diâmetros. | **Explorador** com as posições reais dos planetas e das sondas, a comparação "Quão grande é cada planeta?", um calendário lunar, os próximos eclipses e as aproximações de asteroides. A Lua de hoje e a imagem do dia mantêm-se. |
| **Missões** | Cartões com imagem e texto. | **"Onde estão as sondas"** (trajetórias reais), linha temporal dos próximos marcos, galeria das imagens mais recentes por missão com visualizador ampliado, e cartões que se ampliam ao tocar na imagem. |

## Visualizações e interações

- **Explorador do Sistema Solar** (`window.CosmosOrrery`, reutilizado nas duas páginas):
  - posições heliocêntricas dos 8 planetas e de Plutão para qualquer data (Astronomy Engine), com órbitas reais calculadas para um período;
  - três vistas (interiores, até Neptuno, sondas), escala proporcional ou comprimida (raiz quadrada, assinalada no ecrã), inclinação da vista, rotação por arrasto, zoom;
  - tempo: data, animação (1 dia a 1 ano por segundo, também para trás) e "hoje";
  - painel do planeta: distância ao Sol e à Terra, tempo de luz, período, inclinação, excentricidade, luas e ligação para a ficha.
- **Trajetórias das sondas**: Voyager 1 e 2, New Horizons, Juno, Europa Clipper, JUICE, Psyche, BepiColombo e Parker (último ano). São vetores do JPL Horizons, com o percurso desde o lançamento e, quando o JPL a publica, a trajetória prevista a tracejado (hoje só a da Europa Clipper). O painel indica se a posição é real interpolada, prevista ou a última conhecida.
- **Comparação**: 11 corpos à escolha. Discos à escala real dos diâmetros e tabela com diâmetro, massa, gravidade, temperatura, dia e ano, com barras logarítmicas e o fator em relação à Terra.
- **Calendário lunar**: fase desenhada e iluminação de cada dia às 21 h de Portugal, fases principais com a hora, navegação entre meses.
- **Eclipses**: os 6 próximos da Lua (com visibilidade em Lisboa) e os 6 próximos do Sol (com o local do máximo e a percentagem tapada em Lisboa), calculados no browser.
- **Aproximações de asteroides**: gráfico de data × distância (em distâncias lunares) com os dados do NASA/JPL CNEOS, o tamanho proporcional ao diâmetro e o detalhe de cada asteroide ao tocar.
- **Linha temporal das missões**: marcos futuros de `data/curated/missoes.json` num eixo de anos e em cartões, assinalando o que é previsto.
- **Galeria (ScientificImageGallery)**:
  - 10 separadores: Webb, Hubble, Perseverance, Curiosity, Juno, Europa Clipper, Parker, Artemis, ISS e Voyager;
  - imagens mais recentes da NASA Image and Video Library, só as que nomeiam a missão, primeiro as que a nomeiam no título e sem títulos repetidos;
  - visualizador com setas, teclado, zoom ao tocar, título, data, centro da NASA, ligação para os créditos e para a resolução máxima.

## Dados utilizados

| Dados | Fonte |
|---|---|
| Posições dos planetas, fases da Lua, eclipses | Astronomy Engine 2.1.19 (no browser) |
| Trajetórias das sondas | NASA/JPL Horizons (nova recolha diária `scripts/fetch-trajectories.mjs`, ficheiro `data/trajectories.json`) |
| Diâmetro, massa, gravidade, temperatura, dia, ano, inclinação, excentricidade | NASA Planetary Fact Sheet |
| Aproximações de asteroides | NASA/JPL CNEOS (`data/close-approaches.json`, já existente) |
| Marcos das missões | `data/curated/missoes.json` (já existente, com as fontes das agências) |
| Imagens da galeria | NASA Image and Video Library (API pública, no browser) |

Verificação da recolha das trajetórias no CI (13/12/2026), com 9 sondas:
- **Voyager 1:** 300 pontos.
- **Voyager 2:** 301 pontos.
- **New Horizons:** 255 pontos.
- **Juno:** 561 pontos.
- **Europa Clipper:** 158 pontos passados e 293 previstos.
- **JUICE:** 268 pontos.
- **Psyche:** 232 pontos.
- **BepiColombo:** 595 pontos.
- **Parker:** 183 pontos.

## Ficheiros

Novos: `js/sistema.js`, `js/galeria.js`, `scripts/fetch-trajectories.mjs`, `tests/trajectorias.test.mjs`, `tests/e2e/visual_fase2.py`, `docs/capturas/fase2/*`.
Alterados: `index.html` (Sistema Solar e Missões), `css/visual.css`, `scripts/update-all.mjs` e `.github/workflows/update-data.yml` (recolha diária das trajetórias), `.github/workflows/qualidade.yml` (verificação das trajetórias e teste da fase 2).

## Testes executados

- `npm test`: 35/35 (2 novos).
- `tests/e2e/visual_fase2.py` (novo, no CI): 26/26. Cobre:
  - explorador: data, animação, vistas, clique num planeta;
  - comparação, calendário lunar, eclipses e aproximações;
  - missões: linha temporal, trajetórias, galeria e visualizador (abrir, seguinte, Esc, mudar de missão);
  - telemóvel sem deslocamento horizontal e ausência de erros de JS.
- Navegação (3280 ligações, 15 rotas), pesquisa, funcionalidades, resiliência, recuperação e fase 1: 0 falhas.
- axe-core WCAG A/AA: 0 violações em `#sistema-solar` e `#missoes`.

## Por resolver

- **Modelo 3D**: o explorador é 2,5D (vista inclinável e rotativa em canvas), mais leve e legível no telemóvel. O globo 3D (three.js) fica para a Fase 3, na Terra.
- **Luas no explorador**: não aparecem, porque a esta escala ficariam coladas aos planetas. A lista de luas está na ficha de cada planeta.
- **Trajetórias previstas**: só a Europa Clipper as tem. O Horizons não devolveu trajetória futura para a JUICE e a Psyche.
- **Voyager**: um ponto a cada 60 dias, mais a posição de hoje.
- **Primeira recolha das trajetórias**: o ficheiro só existe depois da primeira recolha diária no main. Até lá, o explorador mostra só os planetas e diz que as trajetórias ainda não estão disponíveis.
- **Capturas**: tiradas sem internet, por isso não têm as imagens externas nem as trajetórias reais.
