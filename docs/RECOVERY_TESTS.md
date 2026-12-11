# COSMOS — Matriz de testes da recuperação funcional

Ramo `fix/cosmos-functional-recovery`. Testes locais corridos em 11/12/2026 com um servidor estático (`python3 -m http.server`) e Chromium (Playwright). O sandbox de testes não tem acesso aos serviços externos (NASA, Open-Meteo, GIBS), o que serve também de teste de resiliência.

| Teste | Em `main` (032c827) | No ramo |
|---|---|---|
| `npm test` (unitários, 28 testes, incluindo 5 novos de `tests/recuperacao.test.mjs`) | 23/23 | 28/28 |
| `tests/e2e/recuperacao.py` (novo, 9 verificações) | **9 falhas** | 9/9 |
| `tests/e2e/auditoria_navegacao.py` (2901 ligações, 14 rotas) | 0 falhas | 0 falhas, 0 erros de JS |
| `tests/e2e/pesquisa_modos.py` | 0 falhas | 0 falhas |
| `tests/e2e/funcionalidades.py` | 0 falhas | 0 falhas |
| `tests/e2e/resiliencia.py` (todos os serviços externos sem resposta) | 0 falhas | 0 falhas |
| Telemóvel (390 × 844): início, observar, planeta, oceanos, atmosfera | — | sem deslocamento horizontal; mapa do céu com 350 px; 0 erros de JS |
| `scripts/build-pages.mjs` (versões `?v=` atualizadas) | — | OK |

## O que `recuperacao.py` verifica

1. Sair de "Onde observar" antes de o catálogo chegar e voltar: a tela do mapa do céu tem largura > 100 px.
2. O mapa deixa de estar em "A preparar o mapa…".
3. Não há erro `createRadialGradient` na consola.
4. Avançar a hora muda a lista de astros visíveis (os controlos alteram o resultado).
5. Planeta Agora: a camada de base escolhida por omissão é a de data mais recente.
6. Página inicial: "Mar hoje" mostra Lisboa.
7. Oceanos: não há intervalos repetidos ("5–5 s").
8. O HTML não contém o aviso de "sandbox".
9. Nenhum erro de JavaScript.

## Integração contínua

`recuperacao.py` foi acrescentado ao workflow `qualidade.yml`. O novo agendamento do `update-data.yml` só pode ser verificado no GitHub depois da integração: ver a lista de execuções nas horas seguintes.

## Verificação depois da publicação (a fazer após aprovação)

- O commit de `main` corresponde ao merge deste ramo.
- O Render publicou essa versão (as versões `?v=` de `js/ceu.js` e `js/terra.js` no HTML servido).
- No site publicado: o mapa do céu desenha, Planeta Agora abre na camada mais recente, "Mar hoje · Lisboa", sem erros na consola.
