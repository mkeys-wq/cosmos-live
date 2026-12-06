# COSMOS — Auditoria e Fase 1 (6 de dezembro de 2026)

## Problemas encontrados no site publicado

| Gravidade | Problema | Estado |
|---|---|---|
| Crítica | O calendário estava **vazio** (`data/events.json` sem categorias): 0 eventos no site publicado | Corrigido — 148 eventos calculados |
| Crítica | A **APOD mostrava o logótipo da NASA com o título "NASA Science"** desde 2 de outubro: a API passou a devolver dados inválidos e a automação gravava-os sem validar | Corrigido — validação + leitura da nova página science.nasa.gov/apod |
| Crítica | Posição da ISS **simulada** (órbita genérica) apresentada como rastreador | Corrigido — cálculo SGP4 a partir de elementos orbitais reais |
| Crítica | **Fotos de Marte vazias**: a API "Mars Rover Photos" foi retirada | Corrigido — feeds oficiais de imagens em bruto dos rovers |
| Alta | Missões desatualizadas: Artemis II "pronta para 2026" (voou em abril), Roman "lançamento a 30 ago" (já lançado), BepiColombo "a caminho" (em órbita desde 21 nov) | Corrigido, com fontes |
| Alta | Afirmação "o próximo eclipse total em Portugal continental é em 2144" | Corrigido: em 2144 a totalidade no continente ocorre com o Sol abaixo do horizonte. Por cálculo, o próximo é a 17 jul 2205 (Açores: 2142 e 2144) |
| Alta | Afirmação não verificada sobre "explosão de um Starlink em dez 2025" e números de satélites fixos de março | Removida; contagens vêm do CelesTrak (16 931 ativos) |
| Alta | Contagem de satélites nunca atualizada (workflow semanal falhava em silêncio) | Corrigido — recolha diária a partir do catálogo |
| Média | Ligações diretas a eventos (`#calendario/x/n`) partiam ao carregar a página (erro de ordem no JavaScript) | Corrigido |
| Média | Datas de superluas, conjunções e eclipses escritas à mão, várias erradas | Substituídas por cálculo, com 9 testes automáticos |
| Média | Horas mostradas no fuso do visitante com rótulo "WEST/UTC" | Todas em hora de Portugal, rotuladas |
| Média | 16 ficheiros duplicados ou do backend na raiz do repositório do site (incl. `server.js`, `db.js`, zips) | Removidos |
| Média | Imagens das missões apontavam para URLs inexistentes da Wikimedia | Substituídas por imagens livres obtidas via API |
| Baixa | Página Arquivo transbordava na horizontal | Corrigido |
| Baixa | Sem meta description, Open Graph, robots.txt, sitemap, favicon | Acrescentados |
| Baixa | Testemunhos sem consentimento explícito | Caixa de consentimento obrigatória |

## O que foi construído

- **Centro de Controlo** (`#controlo`): ISS, Tiangong e Hubble em tempo real sobre mapa com zona noturna e trajetória; passagens visíveis da ISS em Lisboa; próximos lançamentos com contagem; clima espacial (Kp e escalas NOAA); imagem do dia; imagens de Marte; distância das sondas; asteroides próximos; notícias; próximos eventos do céu; tabela do estado de cada fonte.
- Cada bloco indica **fonte, hora da recolha e tipo** (ao vivo, cálculo, periódico, previsão, simulação).
- **Pipeline de dados** (`scripts/`): 10 recolhas independentes; uma falha nunca apaga o último dado válido; estado registado em `data/status.json`.
- **Calendário calculado** (`scripts/compute-sky.mjs`): eclipses com circunstâncias para 6 cidades portuguesas, luas cheias com distância, estações, oposições, elongações, conjunções, chuvas de meteoros com fase da Lua e melhor hora em Lisboa, lançamentos e asteroides.
- Página inicial com faixa "Agora no cosmos".

## Limitações conhecidas

- **Sondas e asteroides** só aparecem depois da primeira execução da automação (o JPL não aceita pedidos diretos do browser).
- **Notícias** ficam em inglês: não há tradução automática para não introduzir erros.
- **Testemunhos sem moderação prévia**: publicam-se logo; a moderação "antes de publicar" exige alterar o backend (`cosmos-api`) — próxima fase.
- O **orrery** é uma simulação ilustrativa e está rotulado como tal.
- **Marcos de missões** são curados à mão e precisam de revisão periódica.
- A precisão dos eclipses além de ~2150 é limitada pela incerteza na rotação da Terra (indicado no texto).

## Próximas fases propostas (por valor)

1. **Moderação de testemunhos** no backend (estado pendente/aprovado, painel admin).
2. **Arquivo histórico pesquisável** em `data/archive.json` com fontes por registo, filtros por época, missão e tema.
3. **Calendário mensal/anual** e filtros por visibilidade em Portugal; mapa celeste da noite.
4. **Enciclopédia** (planetas e luas primeiro) com três níveis de leitura.
5. **Pesquisa universal** sobre calendário, arquivo e enciclopédia.
6. Domínio próprio e monitorização de erros.
