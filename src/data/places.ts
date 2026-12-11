// Places shown on the about-page map (location.sys) and in its timeline.
// Entries without lon/lat appear in the timeline only. `approx` = pin placed at the town, not the exact spot.

export type Place = {
  id: string; year: string; name: string; sub: string; text: string;
  lon?: number; lat?: number; kind: 'life' | 'race' | 'next' | 'ski'; approx?: boolean;
};

export const LIFE: Place[] = [
  { id: 'ostersund', year: '1994', name: 'ÖSTERSUND', sub: 'born', text: 'Where it all started — Jämtland, by lake Storsjön.', lon: 14.6357, lat: 63.1792, kind: 'life' },
  { id: 'skanor', year: '1996', name: 'SKANÖR', sub: 'Tångvallaskolan', text: 'Moved south to Skanör at two and went to school at Tångvallaskolan.', lon: 12.853, lat: 55.41, kind: 'life', approx: true },
  { id: 'sunds', year: '2010', name: 'SUNDSGYMNASIET', sub: 'upper secondary', text: 'Started upper secondary school at Sundsgymnasiet.', lon: 13.0198, lat: 55.4716, kind: 'life', approx: true },
  { id: 'road', year: '2013–15', name: 'ON THE ROAD', sub: 'Däckcenter · Eltecno · travel', text: 'Worked at Däckcenter and Eltecno — and travelled.', kind: 'life' },
  { id: 'lulea', year: '2015–18', name: 'LULEÅ', sub: 'Luleå University of Technology', text: 'Studied at Luleå University of Technology, 2015–2018.', lon: 22.1366, lat: 65.6178, kind: 'life' },
  { id: 'gbg', year: '2019 →', name: 'GOTHENBURG', sub: 'home & work', text: 'Moved here in January 2019. Home ever since — and where I work.', lon: 11.9746, lat: 57.7089, kind: 'life' },
];

export const RACES: Place[] = [
  { id: 'varvet', year: '2024', name: 'GÖTEBORGSVARVET', sub: 'half marathon', text: 'The big one at home: 21.1 km through Gothenburg in 1:58:13 — finished even after the Achilles gave out at Hisingsbron.', lon: 11.9424, lat: 57.6895, kind: 'race', approx: true },
  { id: 'blod', year: '2024 · 2025', name: 'BLODOMLOPPET', sub: '5K · ran it twice', text: 'Gothenburg 5K, twice: 24:02 in 2024, then 22:15 in 2025 — despite colliding with a cyclist halfway through.', lon: 11.985, lat: 57.705, kind: 'race', approx: true },
  { id: 'are', year: '2025 · 2026', name: 'KIA 45K · ÅRE', sub: 'trail · ran it twice', text: 'Twice: 46.6 km / 1,851 m+ on a sprained ankle in 2025, then smashed that time in 2026.', lon: 13.0815, lat: 63.399, kind: 'race' },
  { id: 'kulla', year: '2026', name: 'KULLAMANNEN 50K', sub: 'trail ultra', text: '52.9 km and 884 m+ in north-west Skåne. Next time: the 100 miles.', lon: 12.85, lat: 56.43, kind: 'race', approx: true },
  { id: 'cph', year: 'next', name: 'COPENHAGEN MARATHON', sub: 'next objective', text: 'Next objective. End goal: Kullamannen 100 miles.', lon: 12.5683, lat: 55.6761, kind: 'next' },
];

// Ski resorts visited. `year` holds the country code (shown in the list); pins sit at the resort area.
export const SKI: Place[] = [
  { id: 'ski-hallandsasen', year: 'SE', name: 'HALLANDSÅSEN', sub: 'Skåne / Halland', text: 'The ridge on the Skåne–Halland border — southern Sweden’s home hill.', lon: 13.03, lat: 56.38, kind: 'ski', approx: true },
  { id: 'ski-salen', year: 'SE', name: 'SÄLEN', sub: 'Dalarna', text: 'Sälen in Dalarna — one of Sweden’s biggest ski areas.', lon: 13.21, lat: 61.16, kind: 'ski', approx: true },
  { id: 'ski-are', year: 'SE', name: 'ÅRE', sub: 'Jämtland', text: 'Åre in Jämtland — Scandinavia’s best-known ski resort (and home of the KIA 45K).', lon: 13.0815, lat: 63.399, kind: 'ski', approx: true },
  { id: 'ski-funas', year: 'SE', name: 'FUNÄSFJÄLLEN', sub: 'Härjedalen', text: 'Funäsfjällen in Härjedalen, up against the Norwegian border.', lon: 12.55, lat: 62.54, kind: 'ski', approx: true },
  { id: 'ski-kabdalis', year: 'SE', name: 'KÅBDALIS', sub: 'Norrbotten', text: 'Kåbdalis in Norrbotten, near Jokkmokk — up near the Arctic Circle.', lon: 19.97, lat: 66.15, kind: 'ski', approx: true },
  { id: 'ski-kittelfjall', year: 'SE', name: 'KITTELFJÄLL', sub: 'Lapland', text: 'Kittelfjäll in Swedish Lapland — big mountains, few people.', lon: 15.52, lat: 65.25, kind: 'ski', approx: true },
  { id: 'ski-hemavan', year: 'SE', name: 'HEMAVAN TÄRNABY', sub: 'Lapland', text: 'Hemavan Tärnaby in the Swedish Lapland mountains.', lon: 15.09, lat: 65.82, kind: 'ski', approx: true },
  { id: 'ski-riksgransen', year: 'SE', name: 'RIKSGRÄNSEN & BJÖRKLIDEN', sub: 'far north · Lapland', text: 'Riksgränsen and Björkliden — far above the Arctic Circle, right on the Norwegian border.', lon: 18.13, lat: 68.43, kind: 'ski', approx: true },
  { id: 'ski-svanstein', year: 'SE', name: 'SVANSTEIN', sub: 'Norrbotten', text: 'Svanstein in the Torne Valley, Norrbotten — right by the Finnish border.', lon: 23.89, lat: 66.63, kind: 'ski', approx: true },
  { id: 'ski-dundret', year: 'SE', name: 'DUNDRET', sub: 'Gällivare, Norrbotten', text: 'Dundret, the mountain above Gällivare in Norrbotten — north of the Arctic Circle.', lon: 20.64, lat: 67.11, kind: 'ski', approx: true },
  { id: 'ski-storklinten', year: 'SE', name: 'STORKLINTEN', sub: 'Boliden, Västerbotten', text: 'Storklinten at Boliden, near Skellefteå in Västerbotten.', lon: 20.38, lat: 64.87, kind: 'ski', approx: true },
  { id: 'ski-narvik', year: 'NO', name: 'NARVIK', sub: 'Nordland, Norway', text: 'Narvik, Norway — skiing straight down towards the fjord.', lon: 17.43, lat: 68.44, kind: 'ski', approx: true },
  { id: 'ski-kirovsk', year: 'RU', name: 'KIROVSK', sub: 'Murmansk Oblast, Russia', text: 'Kirovsk in the Khibiny mountains, Russia’s Murmansk Oblast — Arctic skiing on the Kola Peninsula.', lon: 33.67, lat: 67.61, kind: 'ski', approx: true },
  { id: 'ski-niseko', year: 'JP', name: 'NISEKO', sub: 'Hokkaido, Japan', text: 'Niseko on Hokkaido, Japan — famous for its deep powder.', lon: 140.69, lat: 42.86, kind: 'ski', approx: true },
  { id: 'ski-laax', year: 'CH', name: 'LAAX', sub: 'Graubünden, Switzerland', text: 'Laax in Graubünden, Switzerland.', lon: 9.26, lat: 46.81, kind: 'ski', approx: true },
  { id: 'ski-badgastein', year: 'AT', name: 'BAD GASTEIN', sub: 'Salzburg, Austria', text: 'Bad Gastein in the Gastein valley, Salzburg, Austria.', lon: 13.13, lat: 47.11, kind: 'ski', approx: true },
  { id: 'ski-champoluc', year: 'IT', name: 'CHAMPOLUC', sub: 'Aosta Valley, Italy', text: 'Champoluc in the Aosta Valley, Italy — part of the Monterosa ski area.', lon: 7.73, lat: 45.83, kind: 'ski', approx: true },
];

export const PLACES = [...LIFE, ...RACES, ...SKI];
