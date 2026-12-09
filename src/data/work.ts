import type { ArtKey } from '../lib/art';

export type Work = {
  slug: string;
  n: string;
  title: string;
  sub: string;
  role: string;
  year: string;
  tags: string[];
  art: ArtKey;
  lead: string;
  tldr: { role: string; timeline: string; tools: string; outcome: string };
  problem: string;
  quote?: string;
  process: { t: string; d: string }[];
  screens: { name: string; cap: string; note: string; art: ArtKey }[];
  results: { v: string; d: string }[];
  draft?: boolean; // true = copy is still placeholder
};

const placeholderProcess = [
  { t: 'LISTEN', d: '[What you learned from users and stakeholders.]' },
  { t: 'MAP', d: '[How you framed the problem and the flow.]' },
  { t: 'PROTOTYPE', d: '[What you tried, and what you threw away.]' },
  { t: 'BUILD', d: '[How it shipped, and what you built in code.]' },
];
const placeholderResults = [
  { v: '[00%]', d: '[metric or qualitative result]' },
  { v: '[00]', d: '[another result]' },
  { v: '[x00]', d: '[another result]' },
];
const placeholderScreens = (a: ArtKey): Work['screens'] => [
  { name: 'screen_01', cap: '[Screen title]', note: '[One line on the decision behind it]', art: a },
  { name: 'screen_02', cap: '[Screen title]', note: '[One line on the decision behind it]', art: 'grid' },
  { name: 'screen_03', cap: '[Screen title]', note: '[One line on the decision behind it]', art: 'wave' },
];

export const works: Work[] = [
  {
    slug: 'finwatch', n: '01', title: 'FinWatch', sub: 'AML investigation platform', role: 'UI/UX + frontend', year: '2026',
    tags: ['fintech', 'dense UI', 'react'], art: 'fin',
    lead: 'An investigation workspace that helps compliance teams find the one suspicious pattern in a million rows.',
    tldr: { role: 'UI/UX design + frontend\nBahamApps AB', timeline: '[2025–26 · confirm]', tools: 'Figma · TypeScript · React\n[confirm stack]', outcome: '[One measurable result goes here]' },
    problem: 'Investigators triage alerts across several tools. Every false lead costs minutes; every missed one costs attention from a regulator. The interface had to be fast enough for repetition and clear enough for the one case that matters. [Draft copy — replace with your real framing.]',
    quote: 'The best compliance UI is the one that makes the boring 99% disappear.',
    process: [
      { t: 'LISTEN', d: "Shadowed investigators and mapped where an alert actually goes: five tabs, a spreadsheet, and someone's memory." },
      { t: 'MAP', d: 'Reduced the work to three objects — alert, case, report — and designed the flow between them.' },
      { t: 'PROTOTYPE', d: 'Dense but calm: strong hierarchy, keyboard-first, one accent colour for what needs a decision.' },
      { t: 'BUILD', d: 'Implemented the components in React so the design shipped as code, not as a PDF of intentions.' },
    ],
    screens: [
      { name: 'alert_queue', cap: 'Triage at speed', note: '[One line on the decision behind this screen]', art: 'fin' },
      { name: 'entity_graph', cap: 'Follow the money', note: '[One line on the decision behind this screen]', art: 'fin' },
      { name: 'case_timeline', cap: 'Everything, in order', note: '[One line on the decision behind this screen]', art: 'wave' },
    ],
    results: [
      { v: '[−00%]', d: 'time to triage an alert' },
      { v: '[00]', d: 'tools replaced by one workspace' },
      { v: '[x00]', d: 'or a qualitative result, in your words' },
    ],
  },
  { slug: 'ankra', n: '02', title: 'ANKRA', sub: 'Learning & flashcard app', role: 'Product design', year: '2025', tags: ['mobile', 'learning', 'brand'], art: 'ankra',
    lead: '[One-sentence summary of ANKRA.]', tldr: { role: '[Role]', timeline: '[Timeline]', tools: '[Tools]', outcome: '[Outcome]' },
    problem: '[Describe the problem ANKRA solves.]', process: placeholderProcess, screens: placeholderScreens('ankra'), results: placeholderResults, draft: true },
  { slug: 'rc-site', n: '03', title: 'RC Site', sub: 'rc.bahamapps.com hero + video', role: 'Design + frontend', year: '2026', tags: ['web', 'motion'], art: 'rc',
    lead: '[One-sentence summary.]', tldr: { role: '[Role]', timeline: '[Timeline]', tools: '[Tools]', outcome: '[Outcome]' },
    problem: '[Describe the brief.]', process: placeholderProcess, screens: placeholderScreens('rc'), results: placeholderResults, draft: true },
  { slug: 'soaplabs', n: '04', title: 'Soaplabs', sub: 'soaplabs.com storefront', role: 'Design + frontend', year: '2025', tags: ['e-commerce', 'web'], art: 'soap',
    lead: '[One-sentence summary.]', tldr: { role: '[Role]', timeline: '[Timeline]', tools: '[Tools]', outcome: '[Outcome]' },
    problem: '[Describe the brief.]', process: placeholderProcess, screens: placeholderScreens('soap'), results: placeholderResults, draft: true },
  { slug: 'placeholder-05', n: '05', title: '[Placeholder]', sub: 'Case study title goes here', role: 'Role', year: '20XX', tags: ['tag', 'tag'], art: 'wave',
    lead: '[One-sentence summary.]', tldr: { role: '[Role]', timeline: '[Timeline]', tools: '[Tools]', outcome: '[Outcome]' },
    problem: '[Describe the brief.]', process: placeholderProcess, screens: placeholderScreens('wave'), results: placeholderResults, draft: true },
  { slug: 'placeholder-06', n: '06', title: '[Placeholder]', sub: 'Case study title goes here', role: 'Role', year: '20XX', tags: ['tag', 'tag'], art: 'grid',
    lead: '[One-sentence summary.]', tldr: { role: '[Role]', timeline: '[Timeline]', tools: '[Tools]', outcome: '[Outcome]' },
    problem: '[Describe the brief.]', process: placeholderProcess, screens: placeholderScreens('grid'), results: placeholderResults, draft: true },
];
