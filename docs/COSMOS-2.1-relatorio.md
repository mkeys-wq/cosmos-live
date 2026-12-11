# COSMOS 2.1: auditoria de completude e expansão

Data: 11 de dezembro de 2026. Base: o código de `main` depois do PR #10, com os dados reais recolhidos nessa manhã.

## 1. Auditoria inicial

**Como foi feita:**
- Cada uma das 14 páginas do site interativo aberta num browser automático, com espera de 6 segundos.
- Recolha de erros de JavaScript, pedidos falhados, indicadores "a carregar" que nunca acabam, estados vazios, valores `NaN`/`undefined` e imagens partidas.
- Testes de interação dirigidos: filtros, formulários, questionários, pesquisa e mapas.
- A API de testemunhos foi testada em produção e simulada localmente, com lista vazia e publicação.
- A auditoria de navegação clica em todos os 2901 elementos interativos.

**Limitação do ambiente de teste:** a partir daqui não há acesso a imagens da NASA, ao GIBS nem ao Open-Meteo. Essas falhas pertencem ao ambiente e não ao site. Os dados recolhidos pelo GitHub foram verificados no próprio GitHub.

### Matriz (estado encontrado antes desta fase)

| Área | Estado | Observação |
|---|---|---|
| Página inicial | 2 · Parcial | Com 0 testemunhos na API, o cartão da comunidade aparecia como "vazio". |
| Centro de Controlo | 1 · Concluído | Os 11 painéis com dados reais; as 16 recolhas correram bem nessa manhã. |
| Calendário | 1 · Concluído | 159 eventos calculados, vistas por mês, ano e lista. |
| Arquivo histórico | 2 · Parcial | 16 entradas, sem filtros nem pesquisa, e "um arquivo em construção". |
| Satélites e posição orbital | 1 · Concluído | 16 961 satélites ativos, ISS e Tiangong em direto, passagens. |
| Fases lunares e efemérides | 4 · Não implementado | Não havia nascer e pôr do Sol e da Lua, crepúsculos nem calendário lunar. |
| Imagem do dia (APOD) | 2 · Parcial | Tinha imagem e título, mas não tinha descrição nem crédito. |
| Planeador de observação | 1 · Concluído | Qualquer local do mundo. |
| Mapa celeste | 1 · Concluído | Só tinha o catálogo Messier no céu profundo. |
| IPMA, oceanos e marés | 1 · Concluído | |
| Planeta agora | 2 · Parcial | Não tinha vegetação nem aerossóis, e a camada de incêndios não existia no GIBS com o identificador usado. |
| Academia | 2 · Parcial | Percursos e questionários funcionais, mas sem certificado. |
| Testemunhos | 1 · Concluído | Formulário e moderação funcionais; a API respondeu `{"count":0}`. |

## 2. Funcionalidades que estavam incompletas

1. Estado da página inicial sem testemunhos.
2. Descrição e crédito da imagem do dia. Havia também um risco: dizer "domínio público" quando o crédito não era conhecido.
3. Arquivo histórico sem filtros, pesquisa ou cronologia longa.
4. Efemérides do Sol e da Lua.
5. Certificado da Academia.
6. Camadas do Planeta Agora: incêndios, vegetação e aerossóis.
7. Áreas novas pedidas no prompt: Universo Profundo, Laboratório, NGC/IC, Astrofotografia, lançamentos e Monitor Solar.
8. Partilha de páginas.

## 3. Plano executado, por prioridade

1. Correções 1 a 6.
2. Monitor Solar e auroras, com dados que já existiam e recolhas novas.
3. Calendário de lançamentos.
4. Catálogo NGC/IC no mapa do céu.
5. Universo Profundo.
6. Laboratório.
7. Astrofotografia.
8. Partilha e favoritos nas páginas próprias.
9. Testes e auditoria.

## 4. Correções feitas

- **Página inicial:** o cartão vazio deu lugar a um convite a partilhar uma observação. Se a API estiver em baixo, aparece uma mensagem própria.
- **Imagem do dia:**
  - mostra o crédito e a explicação original da NASA, em inglês e identificada como tal;
  - só diz "domínio público" quando a API oficial não indica direitos; a página recolhida pelo método alternativo pode não trazer o crédito;
  - o arquivo só mostra miniaturas de imagens de domínio público.
- **Arquivo histórico:**
  - 30 entradas, de Galileu (1610) a 2026, com fontes;
  - filtros por categoria e por época, pesquisa e estado vazio;
  - inclui o eclipse do Príncipe (1919), ligado a Portugal.
- **Efemérides** (em Céu e observação):
  - nascer e pôr do Sol e da Lua, duração do dia e crepúsculos civil, náutico e astronómico;
  - fase e iluminação da Lua, próximas fases, perigeu e apogeu;
  - calendário lunar mensal, tudo para o local escolhido.
- **Academia:** certificado de conclusão para imprimir, quando todos os temas estão lidos e o questionário está todo certo. Indica que não tem valor oficial.
- **Planeta agora:** entram as camadas de vegetação (NDVI) e aerossóis, escolhidas por padrão a partir do documento de capacidades do GIBS. Confirmado no GitHub: o serviço publica 13 camadas. Os incêndios continuam de fora, porque o GIBS só os publica em formato vetorial e o mapa atual só usa imagens.

## 5. Áreas novas

| Área | Onde | O que faz | Dados |
|---|---|---|---|
| A · Universo Profundo | `/universo-profundo/` | 27 fichas em 10 categorias, com dados, coordenadas, visibilidade em Portugal calculada e ligação ao mapa do céu. | Curados, com fontes da NASA, ESA, ESO e EHT. |
| B · Laboratório | `/laboratorio/` | 8 simulações: gravidade, órbitas (integração de Newton), leis de Kepler, fases da Lua, eclipses, marés, velocidade da luz e viagens. | Constantes NASA e IAU. |
| C · Explorador astronómico | Mapa do céu | Mais 1286 objetos NGC/IC até à magnitude 12, filtros por magnitude e tipo, pesquisa e recomendação de equipamento. | OpenNGC, via d3-celestial (BSD). |
| D · Astrofotografia | `/astrofotografia/` | Guia de equipamento, captura, calibração, empilhamento, processamento e planeamento em Portugal, com calculadoras NPF e de campo de visão. | Curados. |
| E · Exploração espacial | `/lancamentos/` | Próximos lançamentos e resultados, com contagem decrescente, operador, órbita, local, transmissão oficial e filtros. | Launch Library 2. |
| F · Monitor solar e auroras | `/sol/` | Kp medido e previsto, escalas G/R/S, vento solar e Bz, raios X, erupções, ejeções de massa coronal e auroras para o local escolhido, sem prometer o que não há. | NOAA SWPC (recolha alargada), NASA DONKI e OVATION. |
| G · Terra e oceanos | Planeta agora | 2 camadas novas (vegetação e aerossóis). As séries temporais usam a animação por datas que já existia. | NASA GIBS. |
| H · Academia | Academia | Certificados. O Laboratório serve de exercício prático. | |
| I · Comunidade | — | **Não implementado**: precisa de contas e de moderação (ver ponto 7). | |
| Transversal | Páginas próprias | Botões para partilhar e guardar nos favoritos; pesquisa global com os tipos novos. | |

## 6. Testes

- **Testes unitários (23, todos a passar):**
  - integridade do arquivo, da Academia, das páginas geradas, do Universo Profundo e do catálogo NGC/IC;
  - visibilidade em Portugal: Alfa Centauri nunca nasce e a Estrela Polar é circumpolar.
- **Teste e2e `funcionalidades.py`, 0 falhas.** Acrescenta verificações físicas:
  - a órbita geoestacionária tem período de 23 h 56 min;
  - acima de 141 % da velocidade circular atinge-se a velocidade de escape;
  - com o Sol e a Lua em ângulo reto há marés mortas;
  - a regra NPF dá 9,0 s para 24 mm, f/2,8, APS-C e 6000 píxeis;
  - a pesquisa NGC funciona, os filtros do arquivo funcionam e o calendário lunar está completo;
  - o monitor solar e os lançamentos mostram dados.
- **Teste e2e `pesquisa_modos.py`:** 0 falhas.
- **Auditoria de navegação:** 2901 elementos, 0 falhas e 0 erros de JavaScript. Os 33 avisos são cliques em elementos que um filtro anterior escondeu (o arquivo filtrado e a lista do céu, que muda com a hora).
- **Acessibilidade (axe, WCAG 2.2 AA):** sem violações nos modos escuro e claro, em todas as páginas novas e alteradas.
- **Telemóvel (390 px):** sem deslocamento horizontal.
- **No GitHub (cada PR):** as recolhas novas de clima espacial e do GIBS correm de verdade e mostram contagens.

## 7. Dependências externas e limitações

| Dependência | Uso | Limitação |
|---|---|---|
| NOAA SWPC | Kp, escalas, vento solar, raios X, erupções, auroras | Formatos JSON podem mudar; cada parte é opcional e falha sem apagar as outras. |
| NASA DONKI | Ejeções de massa coronal | Usa a chave `NASA_API_KEY` (ou DEMO_KEY, com limite de pedidos). |
| NASA GIBS | Camadas da Terra | Algumas camadas têm lacunas por nuvens ou atrasos de dias. |
| Launch Library 2 | Lançamentos | Plano gratuito com limite de pedidos; descrições em inglês. |
| NASA APOD | Imagem do dia | A API falha com frequência; o método alternativo nem sempre traz o crédito. |
| d3-celestial / OpenNGC | Estrelas, constelações, Messier e NGC/IC | Dados estáticos (época J2000); licença BSD incluída. |
| Supabase (por criar) | Contas, galeria, comentários e perfis da Comunidade | **Bloqueado**: precisa de o dono criar a conta gratuita. |
| Web Push (servidor) | Notificações com o site fechado | Não implementado; há alertas com o site aberto e lembretes .ics. |
| Tradução humana | Explicação da imagem do dia em português | Não se publica tradução automática como facto. |

**Por fazer, com motivo:**
- galeria, perfis, comentários e desafios da comunidade, porque precisam de contas;
- versões 3D do Sistema Solar e dos satélites, por ser trabalho visual grande sem novos dados;
- séries temporais longas do mar e do clima, porque precisam de armazenamento histórico;
- trajetórias de missões, porque não há uma fonte aberta simples.
