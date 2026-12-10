# COSMOS 2.0: estado face ao prompt-mestre e plano por fases

Revisto a 10 de dezembro de 2026. Estados: **Feito** (a funcionar no site), **Parcial** (existe, mas falta uma parte pedida) e **Falta** (ainda não existe).

| # | Área | Estado | O que existe | O que falta |
|---|------|--------|--------------|-------------|
| 1 | Identidade e design | Parcial | Identidade escura e responsiva. Modos escuro, claro e noturno vermelho, mais "Reduzir animações" (dez 2026). | Revisão visual fina do modo claro em ilustrações SVG. |
| 2 | Navegação e pesquisa | Parcial | 9 áreas com subnavegação. Pesquisa global (Ctrl+K ou /) sobre páginas, secções, planetas, missões, eventos, satélites, asteroides, arquivo e Academia. Favoritos e histórico locais. | Páginas individuais por entidade, breadcrumbs, glossário e conceitos na pesquisa. |
| 3 | Centro de Controlo | Feito | ISS e Tiangong em direto, lançamentos, Kp, erupções, asteroides, notícias e estado das fontes, com selos de natureza do dado. | Gráficos históricos de Kp e vento solar. |
| 4 | Observatório digital | Parcial | Planeador mundial dos planetas, com direção, altura, gráfico polar e Lua. | Mapa celeste completo com estrelas, constelações e céu profundo, e modo planetário. |
| 5 | Calendário celeste | Parcial | 7 categorias, ficha por evento com mapa, horários, fontes e exportação .ics. | Vistas mensal e anual, filtros por local e período, lembretes. |
| 6 | Satélites e órbitas | Parcial | Rastreio da ISS e Tiangong, constelações e passagens visíveis de Lisboa. | Globo 3D orbital, fichas por satélite, passagens para qualquer local. |
| 7 | Sistema Solar | Parcial | 8 planetas, escala, cartões com dados e simplificações identificadas. | Planetas anões, luas, cintura de Kuiper, 3D com zoom e comparação. |
| 8 | Missões | Parcial | Missões em curso com estado verificado, imagens com créditos e distâncias das sondas. | Base de dados com missões históricas e futuras e uma página por missão. |
| 9 | Asteroides e cometas | Parcial | Aproximações da NASA/JPL com diâmetro, distância e velocidade, sem risco indicado. | Explorador com órbitas, fichas e escala de Torino/Palermo. |
| 10 | Universo profundo e exoplanetas | Falta | Nada. | Catálogo de exoplanetas (NASA Exoplanet Archive) e áreas de objetos. |
| 11 | Onde observar | Parcial | Locais em Portugal, escala de Bortle, nebulosidade e planeador mundial. | Mapa interativo de locais e "O que posso observar esta noite?" personalizado. |
| 12 | Meteorologia e oceanos | Feito | IPMA (observações, previsões, avisos e estado do mar), Open-Meteo horário, marés e correntes. | Séries temporais mais longas. |
| 13 | Planeta agora | Feito | NASA GIBS com camadas, datas, animação e globo 3D. | Camadas Copernicus. |
| 14 | Academia | Parcial | 3 percursos, questionários com explicação, progresso local e fichas para professores. | Glossário, níveis por idade e mais percursos. |
| 15 | Comunidade | Parcial | Testemunhos com moderação e denúncia de erros. | Fotografias, perfis opcionais, comentários e reações (contas Supabase, a configurar). |
| 16 | Imagem do dia | Parcial | APOD diário com créditos. | Explicação em português e arquivo pesquisável. |
| 17 | Personalização | Parcial | Modo de cor e animações guardados localmente. | Local preferido, unidades e interesses. |
| 18 | Alertas | Falta | Nada. | Avisos no navegador (Web Push) com consentimento. |
| 19 | Arquitetura | Feito | Pipeline em GitHub Actions com cache, estado das fontes, idade dos dados e API com segredos só no servidor. | — |
| 20 | Qualidade científica | Parcial | Selos de medição, cálculo, previsão e simulação, fontes em cada bloco e denúncia de erros. | Data de revisão visível em todos os conteúdos editoriais. |
| 21 | UX, acessibilidade e desempenho | Feito | 0 falhas WCAG 2.2 AA (axe) nos três modos, teclado e mapas carregados a pedido. | Medição de Core Web Vitals em produção. |
| 22 | SEO | Parcial | Metadados, Open Graph, robots e sitemap. | URLs reais por página e entidade, porque o site usa endereços com # que os motores de pesquisa tratam como uma só página. |
| 23 | Segurança e privacidade | Parcial | API com validação, limites de pedidos e CORS fechado. | Token de administração com 24 ou mais caracteres, página de privacidade e e-mail de contacto (decisões adiadas pelo dono). |
| 24 | Testes | Feito | Testes de dados, auditoria de navegação (930 elementos) e teste de pesquisa, modos e calendário, em cada PR. | — |

## Próximas fases propostas

1. **Fase 2b:** páginas individuais com URL próprio para planetas, missões e eventos. Isto resolve a pesquisa, o SEO e a partilha de uma vez.
2. **Fase 3:** mapa celeste interativo, vistas mensal e anual do calendário, e passagens de satélites para qualquer local.
3. **Fase 4:** exoplanetas, planetas anões e luas, explorador de asteroides e base de dados de missões.
4. **Fase 5 e 6:** glossário, "O que posso observar esta noite?", alertas no navegador e fotografias da comunidade (precisa de contas).
