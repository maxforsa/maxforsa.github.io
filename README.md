# Max Forslund — CRT portfolio (Astro)

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in /dist
```

## Edit first
- `src/site.ts` — name, positioning, email, links, résumé path (all TODOs are marked)
- `src/data/work.ts` — case studies. Only FinWatch has draft copy; everything in [brackets] is a placeholder
- `public/portrait.jpg` — drop a photo here; the About page dithers it automatically
- `public/max-forslund-resume.pdf` — the `resume` command and links point here

## How it works
- **Real routes** (`/work`, `/work/finwatch`, `/about`, `/experience`, `/contact`). Works without JS; commands just navigate.
- **Theming**: `<html data-color data-mode data-fx data-motion>` swap CSS variables in `src/styles/global.css`. Saved in `localStorage`; an inline script in `Base.astro` applies it before first paint. Defaults respect `prefers-reduced-motion`.
- **CRT glass**: fixed overlay layers at the bottom of `Base.astro` (scanlines, grain, vignette, glare, flicker, RGB-split edges). `data-fx="off|lite|full"`.
- **Command bar / keyboard**: `src/scripts/app.ts`. Keys: `/` focus prompt, `1–4` jump, arrows + Enter select, `Esc` back, `n`/`p` next/prev case.
- **Commands**: help, work, about, experience, contact, resume, open 01, ls, theme, mode, fx, whoami, clear, coffee, matrix, `sudo hire max`.
- **Contact form** composes a `mailto:` (no backend). Swap for Formspree/Resend/Netlify Forms in `contact.astro`.

## Deploy
Any static host (Vercel, Netlify, Cloudflare Pages). Set `site` in `astro.config.mjs` to your domain.

## Known limits
- Curvature is faked (rounded glass, vignette); no barrel distortion of live HTML (it breaks click positions).
- Fonts are self-hosted via @fontsource (no Google requests).

## Sound credits
UI sound effects in `public/sounds/` are from Fallout 3 / Fallout: New Vegas,
© Bethesda Softworks LLC (a ZeniMax Media company), used with permission.
They are not covered by this project's code license. See `public/sounds/CREDITS.txt`.
