#!/usr/bin/env node
// Próximos lançamentos orbitais — Launch Library 2 (The Space Devs). Sem chave; limite ~15 pedidos/hora.
import { runFeed, http } from './lib/feed.mjs';

const STATUS_PT = {
  Go: 'Confirmado', TBC: 'A confirmar', TBD: 'Data por definir', Hold: 'Em espera',
  'In Flight': 'Em voo', Success: 'Sucesso', Failure: 'Falhou', 'Partial Failure': 'Falha parcial',
};
const PREC_PT = { Second: 'segundo', Minute: 'minuto', Hour: 'hora', 'Morning (local)': 'manhã', 'Afternoon (local)': 'tarde', Day: 'dia', Week: 'semana', Month: 'mês', Quarter: 'trimestre', 'Quarter (Q1)': 'trimestre', 'Quarter (Q2)': 'trimestre', 'Quarter (Q3)': 'trimestre', 'Quarter (Q4)': 'trimestre', 'Half (H1)': 'semestre', 'Half (H2)': 'semestre', Year: 'ano', 'Fiscal Year': 'ano' };

function norm(l) {
  const img = typeof l.image === 'string' ? l.image : (l.image?.thumbnail_url || l.image?.image_url || null);
  const vids = l.vid_urls || l.vidURLs || [];
  const infos = l.info_urls || l.infoURLs || [];
  const st = l.status?.abbrev || l.status?.name;
  return {
    id: l.id,
    name: l.name,
    net: l.net,
    window_start: l.window_start || null,
    window_end: l.window_end || null,
    net_precision: PREC_PT[l.net_precision?.name] || (l.net_precision?.name ? l.net_precision.name.toLowerCase() : null),
    status: st || null,
    status_label: STATUS_PT[st] || l.status?.name || null,
    provider: l.launch_service_provider?.name || null,
    rocket: l.rocket?.configuration?.full_name || l.rocket?.configuration?.name || null,
    mission: l.mission?.name || null,
    mission_type: l.mission?.type || null,
    mission_description: l.mission?.description || null,
    orbit: l.mission?.orbit?.abbrev || l.mission?.orbit?.name || null,
    pad: l.pad?.name || null,
    pad_location: l.pad?.location?.name || null,
    image: img,
    webcast: vids[0]?.url || null,
    info: infos[0]?.url || null,
    webcast_live: !!l.webcast_live,
    probability: typeof l.probability === 'number' ? l.probability : null,
    weather_concerns: l.weather_concerns || null,
    url: infos[0]?.url || vids[0]?.url || null,
  };
}

await runFeed({
  feed: 'launches', file: 'launches.json', label: 'Próximos lançamentos',
  source: 'Launch Library 2 · The Space Devs', sourceUrl: 'https://thespacedevs.com/llapi', kind: 'previsao',
  count: p => p.launches.length,
  run: async () => {
    let data;
    try { data = await http('https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=20&mode=normal'); }
    catch { data = await http('https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=20&mode=normal'); }
    const launches = (data.results || []).map(norm).filter(l => l.name && l.net && !isNaN(new Date(l.net)));
    if (launches.length < 3) throw new Error(`apenas ${launches.length} lançamentos válidos`);
    launches.sort((a, b) => new Date(a.net) - new Date(b.net));
    return { launches };
  },
});
