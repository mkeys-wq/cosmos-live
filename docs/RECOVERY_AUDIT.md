# COSMOS — Diagnóstico da recuperação funcional

Data: 11 de dezembro de 2026, entre as 22:15 e as 23:00 (hora de Lisboa).
Base: `main` em 032c827, que é a versão publicada (confirmado pelos ficheiros servidos: `js/vigia.js` e `vendor/fonts/fonts.css`, e pelas versões `?v=` no HTML).
Ramo das correções: `fix/cosmos-functional-recovery`.

## Como foi feito

- O site publicado (https://cosmos-mzht.onrender.com/) foi aberto num browser real (o browser integrado da aplicação Claude, Chrome 156 em Windows). Percorreram-se as 14 rotas e leu-se, em cada uma, o texto mostrado, os blocos presos em "A carregar/A preparar/A calcular", os valores `NaN`, `undefined` e "—" soltos, e a consola de erros.
- Cada falha encontrada foi reproduzida localmente com um teste automático (`tests/e2e/recuperacao.py`), que **falha nos 9 pontos em `main`** e passa no ramo.
- Limitações: não há acesso ao painel do Render (registos, variáveis de ambiente, definições do serviço). Não foi enviado nenhum testemunho nem relatório de erro em produção, para não publicar dados de teste. O envio foi testado localmente pela suite existente.

## Resultado por área

| Área | Estado no site publicado | Problema provado | Correção |
|---|---|---|---|
| A · Página inicial | Todos os blocos preenchidos (próximo acontecimento com contagem decrescente, imagem do dia, ISS, clima espacial, lançamento, Lua, Portugal agora, descoberta, planetas, missões, céu esta noite, testemunhos). | (1) "Temperatura agora" mostrava observações das 08:00 às 22:00, sem aviso. (2) "Mar hoje" mostrava **Porto Santo**, porque o local procurado era "Lisboa" e o IPMA chama-lhe "Lisboa, costa". | (1) Se a observação tiver mais de 3 h, o título passa a "Última temperatura observada" e cada valor mostra a idade ("há 14 h"). (2) Procura por "Lisboa…". |
| B · Centro de Controlo | Carrega; estados das fontes visíveis; nenhum bloco preso. | — | — |
| C · ISS e satélites | Posição por SGP4 com a época dos elementos (10/12 20:56), passagens de ISS, Tiangong e Hubble para Lisboa, 16 961 satélites ativos. | O HTML ainda continha o aviso antigo "A API externa está bloqueada pelo sandbox do artifact…". Normalmente fica escondido e é substituído por JavaScript, mas é texto errado e aparece a quem lê o código ou usa leitores sem JS. | Aviso removido; o texto passa a vir só do JavaScript (que já distingue "Como calculamos" e "Sem elementos orbitais"). |
| D · Missões | Voyager 1 a 25,94 mil milhões de km (JPL Horizons), lançamentos com T−. | — | — |
| E · Lua e APOD | Lua 7 % iluminada; APOD "Galaxies in the Furnace" de 2026-12-11. | — | — |
| F · Calendário e arquivo | Contagens e navegação a funcionar. | — | — |
| G · Onde Observar | O planeador ("o que posso observar esta noite") funciona. | **O mapa do céu estava avariado**: ficava em "A preparar o mapa…" com a tela a 0 px. Causa: se o utilizador sai da página antes de o catálogo de estrelas chegar, a tela é medida escondida (largura 0), o raio fica negativo, `createRadialGradient` lança `IndexSizeError`, a inicialização para a meio (sem os controlos ligados) e nunca mais tenta. Erro visto na consola do site publicado. | A tela só é medida quando está visível; o desenho não corre com raio ≤ 0; ao voltar à página o mapa volta a ser medido e desenhado; se o catálogo falhar há um botão "Tentar de novo". |
| H · Atmosfera (IPMA) | Avisos, observações e previsões com a hora e a etiqueta "Observação"/"Previsão"; observação antiga marcada "pode não refletir o tempo atual". | (1) As observações tinham 14 h (ver "Recolhas", abaixo). (2) Pressão sem dado aparecia como "—hPa". | (1) Recolhas. (2) Mostra "sem dados". |
| I · Oceanos | Previsão oficial do IPMA e modelo de marés claramente separados ("Previsão" vs "Modelo", com remissão para o Instituto Hidrográfico). | Intervalos repetidos: "5–5 s", "1,0–1,0 m", "18,1–18,1 °C". | Quando mínimo e máximo coincidem mostra-se um só valor. |
| J · Planeta Agora | Mapa, camadas, legendas, créditos, 2D/3D e animação funcionam. | A camada de base por omissão (VIIRS Suomi NPP) tem a última imagem a **2026-11-02**, ou seja, 39 dias. A NASA deixou de publicar imagens novas desse satélite no GIBS. A camada de gelo marinho (AMSRU2) termina em 2025-09-01. Eram apresentadas como "mais recente" sem aviso. | No site: a base por omissão passa a ser a de imagem mais recente (hoje, MODIS Terra de 2026-12-02), e qualquer camada com mais de 7 dias diz "a NASA ainda não publicou imagens mais recentes desta camada (última: há N dias)". Na recolha: para a cor real VIIRS e para o gelo marinho, escolhe-se entre os satélites candidatos (NOAA-21, NOAA-20, Suomi NPP; AMSR2/AMSRU2) o que tem a data mais recente. |
| K · Comunidade | Formulário, consentimento e estado "Ainda ninguém deixou testemunho" corretos; a API responde. | — (envio não testado em produção, ver limitações) | — |

## Recolhas de dados (causa das observações com 14 h)

O workflow `update-data.yml` tinha um cron de 3 em 3 horas, mas o GitHub não executa todos os agendamentos. Execuções reais: 10/12 às 03:04, 18:14 e 21:04; 11/12 às 09:17 e 22:11, ou seja, **intervalos de até 13 h**. As recolhas diárias (GIBS, sondas, satélites) dependiam de um único agendamento às 05:23, que também pode falhar.

Correção: o workflow acorda de hora a hora e `scripts/feeds-due.mjs` decide, a partir de `data/status.json`, se as recolhas frequentes (mais de 2,5 h) ou as diárias (mais de 20 h) estão em atraso. Uma hora sem nada em atraso termina em segundos, sem commit nem deploy, pelo que o número de deploys no Render fica igual ao de antes (cerca de 8 por dia), mas sem buracos de 13 h. O repositório é público, por isso os minutos do GitHub Actions não têm custo.

## O que não foi alterado

Design, secções, conteúdos, dependências, backend, variáveis de ambiente. Nenhum valor fictício foi introduzido.
