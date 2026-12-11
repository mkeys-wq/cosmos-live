# COSMOS 2.0: estado face ao prompt-mestre e plano por fases

Revisto a 11 de dezembro de 2026. Estados: **Feito** (a funcionar no site), **Parcial** (existe, mas falta uma parte pedida) e **Falta** (ainda não existe).

| # | Área | Estado | O que existe | O que falta |
|---|------|--------|--------------|-------------|
| 1 | Identidade e design | Parcial | Identidade escura e responsiva. Modos escuro, claro e noturno vermelho, mais "Reduzir animações" (dez 2026). | Revisão visual fina do modo claro em ilustrações SVG. |
| 2 | Navegação e pesquisa | Feito | 9 áreas, pesquisa global (Ctrl+K) sobre páginas próprias, eventos, missões, corpos, exoplanetas, asteroides, glossário e arquivo; favoritos e histórico locais; breadcrumbs nas páginas próprias. | — |
| 3 | Centro de Controlo | Feito | ISS e Tiangong em direto, lançamentos, Kp, erupções, asteroides, notícias e estado das fontes, com selos de natureza do dado. | Gráficos históricos de Kp e vento solar. |
| 4 | Observatório digital | Feito | Mapa do céu interativo (2851 estrelas, 88 constelações, 110 Messier, Sol, Lua, planetas) para qualquer local, data e hora, com animação, orientação, pesquisa e nascer/culminar/pôr; planeador mundial; modo vermelho. | Planetário 3D. |
| 5 | Calendário celeste | Feito | Vistas por categoria, mês, ano e lista; filtros por categoria, período e visibilidade em Portugal; página própria por evento; exportação .ics com lembrete. | Horários para outros locais além de Portugal. |
| 6 | Satélites e órbitas | Parcial | ISS e Tiangong em direto; passagens visíveis da ISS, Tiangong e Hubble para qualquer local. | Globo 3D orbital e catálogo de satélites com fichas. |
| 7 | Sistema Solar | Parcial | Páginas próprias para o Sol, 8 planetas, 5 planetas anões, 12 luas e 3 regiões (asteroides, Kuiper, Oort), com dados NASA e escala. | Modelo 3D com zoom. |
| 8 | Missões | Feito | Base de dados de 23 missões (NASA, ESA, JAXA, CNSA, ISRO), com cronologia, instrumentos, resultados, estado verificado e fontes. | Mais missões históricas. |
| 9 | Asteroides e cometas | Feito | Explorador com aproximações, órbitas (SBDB), classes, PHA, MOID e lista de vigilância Sentry com Torino e Palermo. | Cometas ativos. |
| 10 | Universo profundo e exoplanetas | Parcial | Catálogo de exoplanetas (NASA Exoplanet Archive, cerca de 6500 planetas) com pesquisa, filtros e 17 fichas; objetos Messier no mapa do céu; glossário de cosmologia. | Páginas de galáxias, nebulosas e buracos negros. |
| 11 | Onde observar | Feito | "O que posso observar esta noite?" personalizado por local, equipamento e interesses; locais em Portugal; planeador mundial com nuvens. | Mapa interativo dos locais escuros. |
| 12 | Meteorologia e oceanos | Feito | IPMA (observações, previsões, avisos e estado do mar), Open-Meteo horário, marés e correntes. | Séries temporais mais longas. |
| 13 | Planeta agora | Feito | NASA GIBS com camadas, datas, animação e globo 3D. | Camadas Copernicus. |
| 14 | Academia | Parcial | 3 percursos, questionários, progresso local, fichas para professores e glossário com 53 termos. | Níveis por idade e mais percursos. |
| 15 | Comunidade | Parcial | Testemunhos com moderação e denúncia de erros. | Fotografias, perfis opcionais, comentários e reações (contas Supabase, a configurar). |
| 16 | Imagem do dia | Feito | APOD diário e arquivo pesquisável que cresce todos os dias, respeitando direitos de autor. | Explicação em português (exige revisão humana). |
| 17 | Personalização | Feito | Modo de cor, animações, local preferido partilhado, equipamento e interesses, favoritos; tudo local, sem conta. | — |
| 18 | Alertas | Parcial | Alertas no browser (ISS, lançamentos, Kp, eventos) com consentimento; lembretes .ics com alarme. | Notificações com o site fechado (Web Push precisa de servidor). |
| 19 | Arquitetura | Feito | Pipeline em GitHub Actions com cache, estado das fontes, idade dos dados e API com segredos só no servidor. | — |
| 20 | Qualidade científica | Parcial | Selos de medição, cálculo, previsão e simulação, fontes em cada bloco e denúncia de erros. | Data de revisão visível em todos os conteúdos editoriais. |
| 21 | UX, acessibilidade e desempenho | Feito | 0 falhas WCAG 2.2 AA (axe) nos três modos, teclado e mapas carregados a pedido. | Medição de Core Web Vitals em produção. |
| 22 | SEO | Feito | Cerca de 230 páginas com URL próprio, canonical, Open Graph, JSON-LD (Article, Event, BreadcrumbList, DefinedTermSet) e sitemap completo. | — |
| 23 | Segurança e privacidade | Parcial | API com validação, limites de pedidos e CORS fechado. | Token de administração com 24 ou mais caracteres, página de privacidade e e-mail de contacto (decisões adiadas pelo dono). |
| 24 | Testes | Feito | Testes de dados, auditoria de navegação (930 elementos) e teste de pesquisa, modos e calendário, em cada PR. | — |

## O que falta e porquê

1. **Fotografias da comunidade, perfis e comentários:** precisam de contas (Supabase, gratuito) e de moderação. Falta o dono criar a conta Supabase.
2. **Notificações com o site fechado:** Web Push precisa de um servidor com chaves VAPID. Até lá, há alertas com o site aberto e lembretes .ics.
3. **Globo 3D de satélites, planetário 3D e Sistema Solar 3D:** trabalho visual grande, sem impacto nos dados. Fica para uma próxima fase.
4. **Explicação da imagem do dia em português:** exige tradução revista por uma pessoa, para não publicar texto automático como facto.
