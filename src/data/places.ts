// Places shown on the about-page map (location.sys) and in its timeline.
// Entries without lon/lat appear in the timeline only. `approx` = pin placed at the town, not the exact spot.

export type Place = {
  id: string; year: string; name: string; sub: string; text: string;
  lon?: number; lat?: number; kind: 'life' | 'race' | 'next'; approx?: boolean;
};

export const LIFE: Place[] = [
  { id: 'ostersund', year: '1994', name: 'ÖSTERSUND', sub: 'born', text: 'Where it all started — Jämtland, by lake Storsjön.', lon: 14.6357, lat: 63.1792, kind: 'life' },
  { id: 'skanor', year: '1996', name: 'SKANÖR', sub: 'Tångvallaskolan', text: 'Moved south to Skanör at two and went to school at Tångvallaskolan.', lon: 12.853, lat: 55.41, kind: 'life', approx: true },
  { id: 'sunds', year: '2010', name: 'SUNDSGYMNASIET', sub: 'upper secondary', text: 'Started upper secondary school at Sundsgymnasiet.', lon: 13.0198, lat: 55.4716, kind: 'life', approx: true },
  { id: 'road', year: '2013–15', name: 'ON THE ROAD', sub: 'Däckcenter · Eltecno · travel', text: 'Worked at Däckcenter and Eltecno — and travelled.', kind: 'life' },
  { id: 'lulea', year: '2015–18', name: 'LULEÅ', sub: 'Luleå University of Technology', text: 'Studied at Luleå University of Technology, 2015–2018.', lon: 22.1366, lat: 65.6178, kind: 'life' },
  { id: 'gbg', year: '2019 →', name: 'GOTHENBURG', sub: 'professional career', text: 'Moved to Gothenburg in January 2019 and started the “professional” career. Home base.', lon: 11.9746, lat: 57.7089, kind: 'life' },
];

export const RACES: Place[] = [
  { id: 'are', year: '2025 · 2026', name: 'KIA 45K · ÅRE', sub: 'trail · ran it twice', text: 'Twice: 46.6 km / 1,851 m+ on a sprained ankle in 2025, then smashed that time in 2026.', lon: 13.0815, lat: 63.399, kind: 'race' },
  { id: 'kulla', year: '2026', name: 'KULLAMANNEN 50K', sub: 'trail ultra', text: '52.9 km and 884 m+ in north-west Skåne. Next time: the 100 miles.', lon: 12.85, lat: 56.43, kind: 'race', approx: true },
  { id: 'cph', year: 'next', name: 'COPENHAGEN MARATHON', sub: 'next objective', text: 'Next objective. End goal: Kullamannen 100 miles.', lon: 12.5683, lat: 55.6761, kind: 'next' },
];

export const PLACES = [...LIFE, ...RACES];
