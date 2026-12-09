// Strava snapshot for the STATS panel on /about.
// Refresh: ask Claude to re-sync from Strava, or edit the values by hand.
// Nothing location-based (routes, maps, home) or body-related (weight) is published.

export const statsMeta = {
  source: 'Strava',
  synced: '2026-12-09',
  profile: 'https://www.strava.com/athletes/111275578',
  next: 'Kullamannen 50K · 2027',
};

const t = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};
/** playful 1–10 level: `slow` seconds = 1, `fast` seconds = 10 */
const lvl = (s: number, slow: number, fast: number) => Math.max(1, Math.min(10, Math.round(1 + (9 * (slow - s)) / (slow - fast))));
const act = (id: string) => `https://www.strava.com/activities/${id}`;

export type Stat = { key: string; label: string; value: string; lvl: number; note: string; when?: string; href?: string };

export const stats: Stat[] = [
  {
    key: 'STREAK', label: 'Weekly streak', value: '125 wks', lvl: 10,
    note: '125 weeks in a row with at least one logged activity — 764 activities and counting. Rain, snow and −23 °C included.',
    when: 'since 22 Jul 2024',
  },
  {
    key: 'MILE', label: 'Fastest mile', value: t(390), lvl: lvl(390, 540, 300),
    note: 'Best mile split from any run. Short, sharp, regretted for about a minute afterwards.',
    when: '16 Feb 2025', href: act('13645732536'),
  },
  {
    key: '5K', label: 'Fastest 5K', value: t(1263), lvl: lvl(1263, 1800, 1020),
    note: 'Personal best over 5 km on the road.',
    when: '1 Jul 2026', href: act('19139462352'),
  },
  {
    key: '10K', label: 'Fastest 10K', value: t(2868), lvl: lvl(2868, 3720, 2160),
    note: 'Personal best over 10 km on the road.',
    when: '10 May 2026', href: act('18452824767'),
  },
  {
    key: 'HALF', label: 'Half marathon', value: t(6445), lvl: lvl(6445, 8400, 4800),
    note: 'Fastest 21.1 km. Proof that pacing is a design problem too.',
    when: '18 May 2025', href: act('14520481722'),
  },
  {
    key: 'MARATHON', label: 'Marathon', value: t(18508), lvl: lvl(18508, 21600, 10200),
    note: 'Fastest 42.2 km on the road. The level is low; the stubbornness score is not.',
    when: '5 Apr 2025', href: act('14090029108'),
  },
  {
    key: 'TRAIL 42', label: 'Trail marathon', value: t(19142), lvl: lvl(19142, 21600, 10200),
    note: 'Fastest 42.2 km on trail — roots, rocks and elevation included. Warm-up for the 50K.',
    when: '31 Oct 2026', href: act('20807400862'),
  },
];
