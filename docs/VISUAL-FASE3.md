# COSMOS · Experiência visual — Fase 3

Ramo `feat/visual-fase3`. Âmbito da fase: Atmosfera, Oceanos e Planeta Terra.

## Secções transformadas

| Secção | Depois |
|---|---|
| **Atmosfera** | **Mapa do tempo** de Portugal (Continente, Madeira, Açores), **gráficos da cidade** e **diagramas educativos**. O mapa mostra a observação das estações do IPMA, com cinco variáveis: temperatura, vento com seta, humidade, chuva nas últimas 24 h e o aviso mais grave. Os gráficos mostram observação e previsão nas mesmas escalas. Os diagramas são o ciclo da água, as altas e baixas pressões e as frentes. A ficha de cada cidade e as explicações mantêm-se. |
| **Oceanos** | **Mapa do mar**: ondulação e temperatura da água (previsão oficial do IPMA, hoje, amanhã e depois) e correntes (modelo, identificado). Ao tocar num ponto aparecem as métricas do IPMA e os gráficos de 3 dias do modelo (ondas, temperatura da água, nível do mar e corrente). Diagramas: circulação termohalina, El Niño e La Niña. Tabela, marés e explicações mantêm-se. |
| **Planeta Terra** | A camada mostrada passa a indicar fonte, data, detalhe máximo (metros por píxel), unidade e a **legenda oficial de cores do GIBS**, quando o GIBS a publica. Há uma opção **dia e noite**: terminador calculado para agora e o ponto onde o Sol está a pique. A nova secção **"As estações do ano"** tem a órbita real com a inclinação do eixo, a Terra iluminada, as métricas para Lisboa e gráficos do ano inteiro. |

## Gráficos (DataChart, `js/graficos.js`)

- **Temperatura**: observada pelo IPMA nas últimas 24 h (linha cheia, com pontos) e prevista pelo modelo para 48 h (tracejado), com a marca "agora".
- **Precipitação**: medida pelo IPMA e prevista pelo modelo (barras, mm) e probabilidade de chuva (%, tracejado).
- **Vento**: médio e rajadas, com setas da direção.
- **Humidade relativa**.
- **5 dias**: mínima e máxima em barra, probabilidade de chuva e estado do tempo (IPMA).
- **Mar**: altura das ondas, temperatura da água (com escala mínima de 2 °C, para não exagerar variações de décimas), nível do mar e corrente.
- **Ano em Lisboa**: duração do dia e altura do Sol ao meio-dia.

Todos os gráficos têm legenda que diz se cada série é observação, previsão ou modelo, valores ao tocar ou passar o rato, e uma tabela para leitores de ecrã.

## Dados utilizados

| Dados | Fonte | Natureza |
|---|---|---|
| Observações das estações, previsão diária, avisos, índice UV | IPMA, dados abertos (`data/atmosfera.json`) | observação / previsão oficial |
| Previsão hora a hora (temperatura, chuva, vento, humidade) | Open-Meteo, CC BY 4.0 (`data/openmeteo.json`) | modelo |
| Ondulação, período, direção, temperatura da água | IPMA, estado do mar (`data/oceanos.json`) | previsão oficial |
| Nível do mar, corrente, ondas e água hora a hora | Open-Meteo / Copernicus Marine (`data/openmeteo.json`) | modelo |
| Camadas de satélite e legendas de cores | NASA GIBS (`data/gibs.json`; legendas novas a partir dos mapas de cores oficiais) | observação / análise |
| Terminador, declinação, distância ao Sol, equinócios e solstícios | Astronomy Engine, no browser | cálculo |

Não foram acrescentadas fontes nem dependências novas.

## Testes executados

- `npm test`: 36/36 (1 novo: leitura das legendas do GIBS).
- `tests/e2e/visual_fase3.py` (novo, no CI): 26/26. Cobre:
  - mapa do tempo: variáveis, regiões, clique na cidade;
  - gráficos: distinção entre observação e previsão, valor ao passar, 5 dias;
  - diagramas;
  - mapa do mar: dia, correntes identificadas como modelo, gráficos;
  - legenda e resolução no Planeta;
  - dia e noite: ponto subsolar no solstício a 23,44° N;
  - estações: dia em Lisboa de 14 h 53 no solstício de junho e de 9 h 27 no de dezembro;
  - telemóvel sem deslocamento horizontal nas três páginas;
  - sem erros de JS.
- Pesquisa, funcionalidades, resiliência, recuperação e fases 1 e 2: 0 falhas.
- axe-core WCAG A/AA: 0 violações em `#atmosfera`, `#oceanos` e `#planeta`.

## Por resolver

- **Pressão atmosférica**: sem gráfico. As estações do IPMA usadas não a publicam de forma regular e o Open-Meteo recolhido não inclui pressão. Pode ser acrescentada à recolha do Open-Meteo, se quiseres.
- **Radar de precipitação**: não foi incluído, por não haver uma fonte aberta com licença clara para reutilização direta.
- **Visualizações da Terra**: o campo magnético e a circulação atmosférica global ficam para mais tarde.
- **Avisos no mapa**: aparecem na cidade de cada distrito ou ilha, sem os contornos oficiais das áreas.
- **Legendas de cores**: o GIBS só publicou mapa de cores para 1 das 8 camadas de dados (aerossóis), segundo a verificação no CI. As outras 7 mostram unidade, data e resolução, mas ainda não a escala de cores. Encontrar o mapa de cores certo de cada camada fica para depois.
- **Capturas**: tiradas sem internet, por isso não têm o fundo do mapa (OpenStreetMap) nem as imagens de satélite.
