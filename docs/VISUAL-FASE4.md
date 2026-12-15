# COSMOS · Experiência visual — Fase 4

Ramos: `feat/visual-fase4` (site) e `feat/observacoes` (cosmos-api). Âmbito da fase: Academia, Almanaque e Comunidade.

## Secções transformadas

| Secção | Depois |
|---|---|
| **Academia** | Nova abertura **"Explorações visuais"** com 7 temas. Cada um começa por uma visualização, tem controlos com efeito real, diz que simplificações faz e termina com um **desafio** (pergunta com explicação). Os percursos, questionários e certificados mantêm-se; o Laboratório continua com gravidade, órbitas, fases, eclipses e marés. |
| **Almanaque** | **Linha do tempo** dos próximos 12 meses, com todos os acontecimentos por categoria e clicáveis. Em cada acontecimento de Sol, Lua ou planetas aparece **"O céu de Lisboa nesse momento"**: carta calculada com a altura e a direção dos astros. Nos planetas, a carta mostra a melhor hora dessa noite. |
| **Comunidade** | **Registos de observação**: formulário (objeto, data, local aproximado, equipamento, descrição, nome opcional, consentimento), cartões com filtro por equipamento, denúncia, remoção pelo autor e moderação no painel de administração. Os testemunhos mantêm-se. |

## Explorações da Academia

| Tema | Visualização | Dados ou fórmula |
|---|---|---|
| Luz e espectro | Espectro de raios gama a rádio, com cursor: comprimento de onda, frequência, energia do fotão, banda, se atravessa a atmosfera e que telescópio observa | E = h·c/λ (CODATA) |
| Vida das estrelas | **Diagrama HR com 4937 estrelas reais** visíveis a olho nu, tocáveis; massa de uma estrela → brilho, duração de vida, destino | Catálogo HYG (CC BY-SA 4.0); L ≈ M³·⁵, t ≈ 10¹⁰ anos × M⁻²·⁵ |
| Buracos negros | Horizonte comparado com Lisboa, a Terra, o Sol ou órbitas; maré no horizonte | r = 2GM/c² (Schwarzschild) |
| Relatividade | Relógios da Terra e da nave; γ, viagem a Proxima Centauri | Relatividade restrita |
| Exoplanetas | **Milhares de exoplanetas confirmados** (período contra raio, por método); simulador de trânsito com curva de luz | NASA Exoplanet Archive; profundidade ≈ (Rp/R★)² |
| Big Bang | Linha do tempo logarítmica do Universo; lei de Hubble | Planck 2018; H₀ = 70 km/s/Mpc (com a "tensão de Hubble" indicada) |
| Alterações climáticas | **CO₂ de Mauna Loa (curva de Keeling) e anomalia da temperatura global** | NOAA GML e NASA GISTEMP v4 (nova recolha diária `scripts/fetch-clima.mjs`, domínio público) |

## Comunidade: API (cosmos-api)

| Pedido | Regras |
|---|---|
| Publicar | Consentimento obrigatório; local aproximado (cidade ou região); sem email nem ligações no texto; campo-armadilha para robôs; máximo de 3 por IP em 10 minutos; data nunca no futuro. |
| Remover | O autor recebe um código no momento da publicação, guardado no seu browser, que lhe permite apagar o registo. |
| Denunciar | Cinco motivos. Duas denúncias de origens diferentes escondem o registo até ser revisto. |
| Moderar | Novo bloco no `admin.html` (publicar, ocultar, rejeitar, apagar), com o `ADMIN_TOKEN`. |

Base de dados: tabelas novas `observations` e `observation_flags` em `migrations/init.sql`, criadas automaticamente quando a API arranca. Não há dependências novas.

## Testes executados

- **API**: `npm test` com Postgres 16 real, 5/5. Cobre publicar, listar, apagar com código, validações, consentimento, ligações e emails, campo-armadilha, denúncias que escondem o registo, moderação, limite por IP, e testemunhos e `/health` sem alterações.
- **Site**:
  - `npm test`: 37/37 (novo teste da leitura dos dados do clima).
  - `tests/e2e/visual_fase4.py` (novo, no CI): 25/25. Cobre:
    - Academia: os 7 temas, controlos e desafio;
    - Almanaque: linha do tempo e céu dos acontecimentos;
    - Comunidade: lista, consentimento, publicar, filtrar, denunciar e apagar, com a API simulada só no teste;
    - telemóvel e ausência de erros de JS.
  - Regressões (pesquisa, funcionalidades, resiliência, recuperação, fases 1 a 3): 0 falhas.
  - axe-core WCAG A/AA: 0 violações em Academia, Almanaque, acontecimento e Comunidade.
- **Fluxo completo com a API real local**: publicar no site, ver no cartão, apagar, ver no painel de administração.

## Por resolver

- **Fotografias da comunidade**: guardar imagens precisa de um serviço de armazenamento, que está por decidir (por exemplo, Supabase Storage no plano gratuito). Até lá, os cartões de objetos Messier e de planetas mostram uma imagem de referência da NASA, identificada como tal.
- **Moderação**: só funciona depois de definires o `ADMIN_TOKEN` no Render (com pelo menos 24 caracteres). Sem ele, a remoção pelo autor e o ocultar automático por denúncias funcionam na mesma.
- **Ilustrações dos acontecimentos**: as chuvas de meteoros não têm carta, porque os radiantes não estão nos dados. Missões e asteroides também não têm, por não haver uma posição no céu a mostrar.
- **Dados do clima**: aparecem depois da primeira recolha diária no ramo principal.
