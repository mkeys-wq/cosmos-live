# COSMOS — almanaque celeste

Site estático em português sobre o céu e o espaço, servido pelo Render a partir deste repositório.
Os dados atualizam-se sozinhos através de uma GitHub Action que corre a cada 3 horas.

## O que é calculado e o que é recolhido

| Dados | Como | Fonte | Frequência |
|---|---|---|---|
| Calendário (eclipses, Lua, estações, planetas, meteoros) | **Cálculo** com Astronomy Engine | órbitas; parâmetros de meteoros da IMO | a cada 3 h (janela de 36 meses) |
| Posição da ISS, Tiangong e Hubble; passagens visíveis | **Cálculo no browser** (SGP4, satellite.js) | elementos orbitais do CelesTrak | elementos a cada 3 h, posição a cada segundo |
| Fase e distância da Lua | **Cálculo no browser** | Astronomy Engine | contínuo |
| Imagem astronómica do dia | Recolha | NASA APOD (API; se falhar, science.nasa.gov/apod) | a cada 3 h |
| Próximos lançamentos | Recolha | Launch Library 2 (The Space Devs) | a cada 3 h |
| Notícias | Recolha | Spaceflight News API | a cada 3 h |
| Clima espacial (Kp, escalas G/S/R) | Recolha | NOAA SWPC | a cada 3 h |
| Asteroides próximos | Recolha | NASA/JPL Small-Body Database | a cada 3 h |
| Imagens dos rovers em Marte | Recolha | feeds de imagens em bruto da NASA/JPL | a cada 3 h |
| Distância das sondas | Recolha | NASA/JPL Horizons | diária |
| Satélites ativos por constelação | Recolha | CelesTrak | diária |
| Imagens das missões | Recolha | Wikimedia Commons | diária |
| Marcos de missões | **Curado à mão, com fonte** | `data/curated/milestones.json` | rever a cada 3 meses |

Regras: cada dado no site mostra a fonte, a hora da recolha e o tipo (ao vivo, cálculo, periódico, previsão, simulação).
Se uma fonte falhar, o site mantém o último dado válido e o painel "Estado das fontes" mostra a falha.

## Estrutura

```
index.html            página única (rotas por #hash)
admin.html            painel de moderação de testemunhos (token)
css/cosmos-live.css   estilos do Centro de Controlo e componentes novos
js/cosmos-live.js     carregamento de dados, Centro de Controlo, ISS, Lua, calendário
vendor/               Astronomy Engine 2.1.19 e satellite.js 5.0.0 (MIT), servidos localmente
data/                 dados gerados — não editar à mão (exceto data/curated/)
scripts/              recolhas (fetch-*.mjs), cálculo (compute-sky.mjs), utilitários (lib/)
tests/                testes do calendário contra datas publicadas
.github/workflows/    update-data.yml
```

## Comandos

```bash
npm install
npm run compute-sky        # recalcula data/events.json
npm run update-data        # corre todas as recolhas (precisa de internet)
npm test                   # valida o calendário contra eclipses, estações e oposições conhecidas
python3 -m http.server     # pré-visualizar em http://localhost:8000
```

## Atmosfera, Oceanos e Planeta Terra

| Dados | Fonte | Script | Frequência |
|---|---|---|---|
| Observações (estação mais próxima), previsão a 5 dias, avisos, índice UV | IPMA, dados abertos (api.ipma.pt) | `fetch-ipma.mjs` → `data/atmosfera.json` | 3 h |
| Estado do mar a 3 dias (ondulação, período, direção, temperatura da água) | IPMA | `fetch-ipma.mjs` → `data/oceanos.json` | 3 h |
| Camadas de satélite do Planeta Agora (zoom, formato, data mais recente, legenda) | NASA GIBS, documento WMTS | `fetch-gibs.mjs` → `data/gibs.json` | diária |
| Previsão hora a hora (48 h) para 10 cidades | Open-Meteo (ECMWF e serviços nacionais), CC BY 4.0 | `fetch-openmeteo.mjs` → `data/openmeteo.json` | 3 h |
| Marés (horas e alturas estimadas), correntes, temperatura da água ao largo de 15 pontos | Open-Meteo Marine (Copernicus Marine), CC BY 4.0 | `fetch-openmeteo.mjs` | 3 h |
| Clorofila e salinidade; imagens globais para o globo 3D | NASA GIBS (WMTS e WMS) | `fetch-gibs.mjs` | diária |
| Fases de maré (vivas/mortas) | Cálculo das fases da Lua (Astronomy Engine) | no browser | contínuo |

Sem dados, cada página mostra uma mensagem e ligação para a fonte oficial; nunca dados de exemplo. O mapa usa o Leaflet 1.9.4 (BSD-2), servido de `vendor/`.

**Licença do Open-Meteo:** a API gratuita só pode ser usada sem fins comerciais (sem subscrições nem publicidade). Antes de lançar o COSMOS Plus ou publicidade, contratar a licença comercial do Open-Meteo ou retirar `fetch-openmeteo.mjs`.

As marés do modelo são estimativas em relação ao nível médio do mar e não substituem as tabelas oficiais do Instituto Hidrográfico.

O globo 3D usa o three.js 0.170 (MIT), servido de `vendor/` e carregado só quando o visitante o abre.

## Academia

Os percursos estão em `data/curated/academia.json` (objetivos, temas, questionário com explicação e fonte por pergunta, ficha para professores). `npm test` verifica que cada pergunta tem uma única resposta válida e que cada tema aponta para um elemento existente. O progresso fica só no `localStorage` do visitante; não há contas.

## Auditoria de navegação

```bash
python3 -m http.server 8765 &
python3 tests/e2e/auditoria_navegacao.py http://localhost:8765/            # sem verificar ligações externas
python3 tests/e2e/auditoria_navegacao.py http://localhost:8765/ --externos # com verificação (precisa de rede)
```

Percorre todas as rotas e as fichas do calendário, inventaria cada elemento interativo e testa-o (destino existe, o clique produz efeito, acessível por teclado, erros de JavaScript). Relatório em `docs/auditoria/`. A GitHub Action `qualidade.yml` corre-a em cada pull request e às segundas-feiras.

## Configuração no GitHub

- **Secret** `NASA_API_KEY` (Settings → Secrets and variables → Actions). Sem ela usa-se `DEMO_KEY`, com limites baixos.
- **Permissões** Settings → Actions → General → Workflow permissions → *Read and write*.
- Para forçar uma atualização: separador Actions → "Atualizar dados do COSMOS" → *Run workflow*.

## Arquivo histórico (COSMOS SCIENCE TRUST)

A página Arquivo lê `data/curated/archive.json`. Cada entrada tem `sources` (fonte primária, obrigatória), `status` (`verificado`, `a_verificar`, `revisao`, `corrigido`, `desatualizado`), `review_note` (obrigatória se o estado não for `verificado`), `last_verified` e `history` (registo de alterações, nunca apagar linhas). `npm test` falha se alguma destas regras for violada.

Cada entrada tem um botão "Comunicar erro" que envia o relatório para `POST /api/reports` no `cosmos-api`. Os relatórios são revistos no `admin.html`.

Ao corrigir uma entrada: atualizar o texto, mudar `status` para `corrigido`, acrescentar uma linha a `history` com a data, o motivo e a fonte, e atualizar `last_verified`.

## Acrescentar um marco de missão

Editar `data/curated/milestones.json`. Cada entrada precisa de `date`, `precision` (minuto, dia ou mês), `title`, `description`, `source` e `sourceUrl`. Não entram eventos sem fonte.


## Páginas próprias (geradas)

`node scripts/build-pages.mjs` gera páginas estáticas com endereço próprio, o índice de pesquisa (`data/search-index.json`) e o `sitemap.xml`:
`/universo/<corpo>/`, `/missoes/<missão>/`, `/eventos/<evento>/` (com `.ics`), `/exoplanetas/`, `/asteroides/`, `/glossario/` e `/imagem-do-dia/`.
A GitHub Action corre-o depois de cada recolha de dados. Dados curados: `data/curated/corpos.json`, `missoes.json`, `glossario.json` e `ceu.json` (estrelas e constelações, do d3-celestial, licença BSD em `vendor/d3-celestial-data/`).
Recolhas diárias novas: `fetch-exoplanets.mjs` (NASA Exoplanet Archive), `fetch-small-bodies.mjs` (JPL Sentry e SBDB) e `apod-archive.mjs`.
