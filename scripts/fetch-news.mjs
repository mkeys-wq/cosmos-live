#!/usr/bin/env node
// Notícias espaciais — Spaceflight News API (The Space Devs), que agrega fontes como NASA, ESA,
// SpaceNews, Space.com, Spaceflight Now. Os títulos ficam no idioma original: não traduzimos
// automaticamente para não introduzir erros.
import { runFeed, http, isUrl } from './lib/feed.mjs';

await runFeed({
  feed: 'news', file: 'news.json', label: 'Notícias das agências e imprensa especializada',
  source: 'Spaceflight News API · The Space Devs', sourceUrl: 'https://spaceflightnewsapi.net/', kind: 'periodico',
  count: p => p.articles.length,
  run: async () => {
    const d = await http('https://api.spaceflightnewsapi.net/v4/articles/?limit=18&ordering=-published_at');
    const articles = (d.results || [])
      .filter(a => a.title && isUrl(a.url))
      .map(a => ({
        id: a.id, title: a.title.trim(), url: a.url,
        image: isUrl(a.image_url) ? a.image_url : null,
        site: a.news_site || null,
        summary: (a.summary || '').trim().slice(0, 400),
        published_at: a.published_at,
      }));
    if (articles.length < 3) throw new Error('poucas notícias válidas');
    return { language: 'en', articles };
  },
});
