// Types for draft case-study pages (components/CaseDraft.astro).
export type Block =
  | { t: 'prose'; text: string[]; quote?: string; quoteSrc?: string; quoteLabel?: string }
  | { t: 'cards'; items: { label: string; title: string; text: string }[] }
  | { t: 'frames'; kind: 'phone' | 'browser'; items: { name: string; cap: string; note?: string; src?: string }[] }
  | { t: 'nums'; items: { label: string; v: string; d: string }[] }
  | { t: 'flow'; items: { title: string; text: string }[] };
export type Section = { id: string; n: string; title: string; toc?: string; blocks: Block[] };
