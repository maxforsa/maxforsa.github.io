// Experience page content — from the CV (public/max-forslund-resume.pdf, 2026). Newest first.

export const profile =
  'Product Designer and UX lead with 7+ years across consulting, product companies and freelance, who designs and builds. I’ve shaped e-commerce, streaming and telecom platforms for Volvo Penta, RTL+ and Jio, and now build AI-driven fintech products at Soap Labs. Strong in visual craft and design systems, and I bridge design and engineering so designs ship as intended.';

export type Sub = { role: string; org: string; year?: string; text: string };
export type Job = {
  hash: string; from: string; to: string; kind: string;
  org: string; role: string; summary: string; subs?: Sub[]; tags?: string[];
};

export const jobs: Job[] = [
  {
    hash: 'a7c3e91', from: 'SEP 2025', to: 'NOW', kind: 'startup',
    org: 'Soap Labs', role: 'UI/UX Engineer',
    summary: 'Building a next-gen AML platform powered by AI. Soap Labs is an independent technology company spun out from Frank Penny, the Nordics’ leading AML consultancy.',
    subs: [
      { role: 'UI/UX Engineer', org: 'Soap Labs', text: 'Built the soaplabs.com website together with Frank Penny’s brand director, and designed the UI and design system for the Soap Labs AML platform. Used Moatless, Soap Labs’ open-source AI workflow tool, to take features from concept to working code, keeping design and code in sync. Working with Moatless has taught me how to use AI efficiently across all my work.' },
    ],
    tags: ['fintech', 'AML', 'design system', 'AI workflows'],
  },
  {
    hash: '5be0f42', from: 'JUN 2020', to: 'NOW', kind: 'freelance',
    org: '@maxforsa', role: 'Freelance',
    summary: 'Always creating something, somewhere. For small and big clients, or just for upskilling and learning new things — sometimes alongside consulting roles.',
    subs: [
      { role: 'UI/UX Designer', org: 'Prepaire Labs', year: '2024', text: 'Building apps and content for Prepaire Labs, a healthcare technology company advancing drug discovery and precision medicine by combining deep learning with real-world biological data.' },
      { role: 'Product Designer', org: 'Jio / AKQA', year: '2022', text: 'Part of AKQA’s team redesigning the experience across Jio’s digital ecosystem, one of India’s largest telecom and digital platforms. Designed MyJio — the all-in-one app for managing Jio telecom and home services, payments and digital entertainment — and contributed to a brand-new design system.' },
      { role: 'Product Designer', org: 'RTL+ / AKQA', year: '2021', text: 'Helped rebrand and build RTL Media Group’s new streaming service, RTL+, from the ground up. Designed the mobile streaming experience and contributed to the new design system. RTL+ now reaches 10.7M monthly average cumulative net streaming users.' },
    ],
    tags: ['healthtech', 'telecom', 'streaming', 'mobile'],
  },
  {
    hash: '3d91b07', from: 'APR 2022', to: 'SEP 2025', kind: 'consulting',
    org: 'Annevo × Volvo Penta', role: 'UX Lead / UI/UX Designer',
    summary: 'Consultant for Annevo and Volvo Penta, also creating branding and marketing content for internal and external projects at Annevo.',
    subs: [
      { role: 'UX Lead / UI/UX Designer', org: 'Volvo Penta', text: 'Led UX for the redesign of a global e-commerce platform serving a complex dealer network, working with two development teams. Ran stakeholder workshops, user interviews and usability tests to shape the direction. Designed both the customer-facing UI and the internal dealer platform, and contributed components to Volvo Penta’s new design system.' },
    ],
    tags: ['e-commerce', 'B2B', 'research', 'design system'],
  },
  {
    hash: 'e04f6c8', from: 'JAN 2019', to: 'OCT 2020', kind: 'consulting',
    org: 'Acando / CGI', role: 'Consultant / UX Designer',
    summary: 'Started my career in Acando’s market-leading trainee programme (Acando was later acquired by CGI Sverige), combining consulting assignments with courses and training.',
    subs: [
      { role: 'UX Designer → UX Lead & Scrum Master', org: 'Arrow Truck Sales / Volvo Trucks', text: 'Redesigned the Arrow Truck Sales e-commerce platform to increase conversion and sales. The results led Volvo Trucks to take over Arrow’s operations, and I stepped up as UX Lead and Scrum Master for the Volvo Trucks platform, designed to scale across Europe.' },
      { role: 'Digital marketing & branding', org: 'Talent Branding Network', text: 'Responsible for the digital marketing and branding of the trainee programme — content for campaigns and branding material.' },
    ],
    tags: ['e-commerce', 'leadership', 'scrum'],
  },
];

export const education = {
  hash: '0c2a9d5', from: '2015', to: '2018',
  org: 'Luleå University of Technology', role: 'Bachelor’s Degree in Informatics',
  summary: 'Digital Service Innovation — design & web development. Bachelor thesis done together with the digital agency Samuraj, awarded the highest grade.',
};

export const skills: [string, string[]][] = [
  ['DESIGN', ['visual & UI design', 'design systems', 'prototyping', 'interaction design', 'branding']],
  ['BUILD', ['React', 'HTML/CSS', 'Git/GitHub', 'AI-assisted workflows']],
  ['TOOLS', ['Figma', 'Adobe Creative Suite', 'VS Code', 'Claude Code', 'Moatless']],
];
export const languages: [string, string][] = [['Swedish', 'native'], ['English', 'professional']];
