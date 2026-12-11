# Auditoria técnica: porque é que o COSMOS aparece em "A carregar…"

Data: 11 de dezembro de 2026. Feita sem browser ligado ao site publicado. O site publicado foi lido através de pedidos aos seus ficheiros; o JavaScript foi executado numa cópia local idêntica (mesmo código e mesmos dados), com os serviços externos parados, a falhar ou sem dados.

## Limitações declaradas

- **Render:** sem acesso ao painel, aos registos de build e execução nem às variáveis de ambiente. Fica por confirmar se os cabeçalhos do `render.yaml` estão aplicados: isso depende de o serviço estar ligado ao Blueprint.
- **Site publicado:** a rede deste ambiente bloqueia o domínio `cosmos-mzht.onrender.com` e os serviços externos (Open-Meteo, imagens da NASA, GIBS), por isso não foi possível executar o JavaScript do site publicado.
- **O que é verificável:** o código publicado (ficheiros servidos), os dados publicados (`data/status.json`) e os registos do GitHub Actions.

## Etapa 1: projeto

| Item | Valor |
|---|---|
| Repositório | `mkeys-wq/cosmos-live` (site estático e recolha de dados) e `mkeys-wq/cosmos-api` (Express + Postgres, testemunhos) |
| Ramo de produção | `main`. Os ramos `feat/*` e `fix/*` são de trabalho e entram por PR. |
| Raiz | `/`: `index.html` é o site interativo; as páginas próprias são geradas em `/universo/`, `/missoes/`, etc. |
| Tecnologia | HTML, CSS e JavaScript sem framework e sem passo de build. Bibliotecas em `vendor/` (Astronomy Engine 2.1.19, satellite.js 5.0.0, three.js 0.170, Leaflet 1.9.4). Recolha em Node 20 (`scripts/`). |
| Render | Serviço estático `cosmos`, `buildCommand: ""`, `staticPublishPath: ./`, reescrita de `/*` para `/index.html`. |
| Último commit publicado | `b849aaf` (PR #11). Confirmado: o site serve `js/efemerides.js`, criado nesse commit, e a página tem a secção "Sol, Lua e efemérides". |
| Recolha de dados | 16 fontes com `ok: true` na recolha das 09:23 UTC. As execuções agendadas (de 3 em 3 horas) correm com falhas de horário do GitHub: entre 2 e 4 por dia. |

**Conclusão da etapa 1:** as alterações estão guardadas e publicadas. O problema não é de publicação.

## Etapas 2, 3 e 5: diagnóstico

### Teste decisivo

O site foi aberto com todos os serviços externos sem resposta, uma situação que acontece quando uma rede, um bloqueador ou uma ligação lenta retém um pedido.

| Versão | Resultado |
|---|---|
| Antes da correção (`b849aaf`) | A página **nunca fica pronta**: limite de 15 s excedido em todas as 13 páginas, sem nenhum erro de JavaScript. Todos os blocos ficam em "A carregar…" e "—". |
| Depois da correção | Página pronta em 0,0–0,3 s, nenhum bloco preso, sem erros. |

### Os cinco problemas mais graves

1. **Fontes do Google a bloquear todo o JavaScript.**
   - **Origem:** a folha `fonts.googleapis.com/css2` estava no `<head>` como folha de estilos normal.
   - **Mecanismo:** os browsers não executam scripts, mesmo com `defer`, enquanto uma folha de estilos anterior não chega. Se o Google Fonts demora ou não responde (rede lenta, bloqueador de privacidade, firewall, DNS), nenhum script corre e todos os blocos ficam no texto inicial "A carregar…" e "—", exatamente o que foi descrito.
   - **Efeito secundário:** pedir tipos de letra ao Google envia o IP do visitante a terceiros, o que é um problema de RGPD.
2. **Ficheiros JS e CSS sem versão.**
   - **Mecanismo:** os mesmos endereços (`js/cosmos-live.js`) eram usados em todas as publicações. Um browser com cópias antigas em cache pode juntar o HTML novo ao JavaScript antigo, ou mostrar a versão anterior, o que explica "a versão publicada continua praticamente igual".
   - **Agravante:** a regra de cache do `render.yaml` para `/*.html` não abrange a página principal `/`.
3. **Testemunhos sem limite de tempo.**
   - **Mecanismo:** a API está num plano gratuito do Render que adormece após 15 minutos sem uso; o primeiro pedido demora até cerca de 1 minuto.
   - **Efeito:** a página inicial e a Comunidade mostravam "A carregar testemunhos…" sem explicação durante esse tempo, e para sempre se a ligação ficasse pendurada.
4. **Sem compatibilidade com browsers mais antigos.**
   - **Mecanismo:** o código usa `Array.prototype.at` (Safari < 15.4, Chrome < 92), `AbortSignal.timeout` (Safari < 16, Chrome < 103) e `requestSubmit` (Safari < 16).
   - **Efeito:** nesses browsers, o planeador falhava logo ao arrancar e vários painéis davam erro a meio. Num computador ou tablet com um browser desatualizado, partes do site ficavam em "A carregar".
5. **Esperas longas e sem retorno.**
   - **Planeador:** podia esperar até 20 s pelo Open-Meteo (dois pedidos de 10 s seguidos) antes de mostrar qualquer resultado.
   - **Dados do site:** sem limite de tempo; numa rede móvel fraca, um pedido pendurado deixava o bloco a carregar indefinidamente.
   - **Sem dados:** os campos da ISS, do próximo acontecimento e da imagem do dia ficavam em "—" sem explicação.

### Integrações (etapa 3)

| # | Integração | Onde corre | Verificação | Estado |
|---|---|---|---|---|
| 1 | NASA APOD | Recolha (servidor do GitHub) | `ok` às 09:23 UTC. A API falha muitas vezes; usa a página da NASA como alternativa, que pode não trazer o crédito. | Funciona, com alternativa |
| 2 | IPMA | Recolha | `ok` (observações, avisos, estado do mar) | Funciona |
| 3 | NOAA SWPC | Recolha | `ok`. O vento solar mudou de endereço (404) e passou a usar o serviço RTSW. Contagens no GitHub: Kp 24, vento 48, raios X 25, erupções 37, auroras 8688 pontos. | Funciona |
| 4 | CelesTrak | Recolha | `ok`: 16 961 satélites ativos e órbitas da ISS e da Tiangong | Funciona |
| 5 | JPL Horizons | Recolha | `ok`: 11 sondas | Funciona |
| 6 | NASA NEO (CNEOS e SBDB) | Recolha | `ok`: 136 aproximações, 2271 objetos Sentry | Funciona |
| 7 | Astronomy Engine | Browser (`vendor/`) | Local, sem rede; testado (Estrela Polar, M31, efemérides) | Funciona |
| 8 | Open-Meteo | Recolha e browser (planeador) | Recolha `ok`. No browser passa a ter limite de 6 s e usa a hora solar se não responder. | Funciona, com alternativa |
| 9 | NASA GIBS | Recolha (camadas) e browser (mosaicos) | `ok`: 13 camadas. Os mosaicos que não carregam deixam o mapa vazio, mas não bloqueiam a página. | Funciona |
| 10 | The Space Devs | Recolha | `ok`: lançamentos e notícias. Plano gratuito com limite de pedidos. | Funciona |
| — | API de testemunhos | Browser → `cosmos-api-s0te.onrender.com` | Responde `{"count":0}`; CORS autoriza o site; arranque lento quando adormecida | Funciona, com arranque lento |

**Autenticação:** só a DONKI e a APOD usam chave (`NASA_API_KEY`, guardada como segredo no GitHub); as restantes são públicas. Nenhuma chave está no código do site.

## Etapa 6: tabela de problemas e correções

| Funcionalidade | Ficheiros | Problema | Causa técnica | Correção | Testes |
|---|---|---|---|---|---|
| Todo o site | `index.html`, `admin.html`, `scripts/build-pages.mjs` | Tudo em "A carregar…" se o Google Fonts não responde | Folha de estilos externa bloqueia a execução dos scripts | Tipos de letra servidos pelo próprio site (`vendor/fonts/`, licença OFL) | `resiliencia.py`: antes 13/13 páginas sem arrancar; depois 0 falhas |
| Todo o site | `scripts/build-pages.mjs`, `render.yaml`, `qualidade.yml` | Versões antigas em cache | Endereços sem versão; regra de cache não cobria `/` | `?v=<hash>` em todos os JS e CSS, gerado automaticamente; `no-cache` para `/` e `*.html`; o GitHub recusa versões desatualizadas | Verificação na CI |
| Página inicial e Comunidade | `index.html`, `js/home.js` | "A carregar testemunhos…" sem fim | API adormecida; sem limite de tempo | Aviso de arranque após 5 s, limite de 60 s e botão "Tentar de novo" | `resiliencia.py` |
| Browsers antigos | `js/compat.js` (novo) | Erros em Safari < 16 e Chrome < 103 | APIs recentes sem alternativa | Alternativas para `.at`, `AbortSignal.timeout` e `requestSubmit`, mais um `cosmosFetch` com limite de tempo | Testes e2e |
| Planeador | `js/planetas.js` | Até 20 s em "A calcular…" | Dois pedidos seguidos de 10 s | Limites de 6 s e 5 s; não repete se o serviço não respondeu | `resiliencia.py` (#observar) |
| Dados do site | `js/cosmos-live.js`, `js/terra.js`, `js/sol.js`, `js/lancamentos.js` | Pedidos sem limite | `fetch` sem tempo máximo | Limite de 20 s e estados de erro | Cenário "sem dados" |
| Todos os blocos | `js/vigia.js` (novo) | Qualquer bloco esquecido em carregamento | Falta de rede de segurança | Ao fim de 25 s, mensagem de erro honesta e botão para tentar de novo; não inventa dados | `resiliencia.py` |
| ISS, próximo acontecimento, imagem do dia | `js/cosmos-live.js`, `index.html` | "—" sem explicação quando faltam dados | Nenhum estado vazio definido | "sem dados" ou "indisponível de momento" | Cenário "sem dados" |

## Etapa 8: publicação

Fica registada no PR desta correção e na verificação do site publicado depois do deploy (ver a resposta na conversa).
