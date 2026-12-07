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
