# Golden Hero — website redesign concept

A redesign proposal for [golden-hero.com](https://golden-hero.com), the Hong Kong
marketing and sales consultancy. Same name, same copy, same gold-on-charcoal
brand, rebuilt as an editorial site with a working back office.

> This is a concept preview, not the company's live website. Every page says so
> in a bar at the top, and pages are marked `noindex`.

## What is in here

| Path | What it is |
| --- | --- |
| `site/` | The built website. Plain HTML, CSS and JS, no framework. This folder is what gets hosted. |
| `site/admin/` | The back office: an inbox for everything the forms collect. |
| `src/` | Page sources and shared partials (header, footer, pop-ups). |
| `build.mjs` | Stitches `src/` into `site/`. No dependencies. |
| `server/server.js` | Small Node back end. Serves the site and saves submissions to a text file. No dependencies. |

## Run it

```bash
npm run dev          # build, then serve at http://localhost:3000
```

- Website: <http://localhost:3000/>
- Back office: <http://localhost:3000/admin/> — passcode `goldenhero`
- Saved data: `server/data/submissions.txt` (one JSON record per line), CVs in `server/data/uploads/`

Change the passcode and port with environment variables:

```bash
ADMIN_KEY="something-long" PORT=8080 npm start
```

## Two storage modes

The front end checks for the back end at `api/health` when a form is sent.

| Mode | When | Where submissions go |
| --- | --- | --- |
| **Server storage** | The Node server is running | `server/data/submissions.txt`, shared by everyone |
| **Demo storage** | Static hosting such as GitHub Pages | The visitor's own browser (`localStorage`) |

On GitHub Pages there is no server, so the back office shows only what was
submitted from the same browser, and its passcode is cosmetic. Use the
"Load sample entries" button to see a full inbox. To collect real submissions,
host `server/server.js` on any Node host and put it behind HTTPS.

## What works

- Contact form, three-step "free assessment" pop-up, job application with CV upload
- Inline validation with plain-language errors, success states with a reference number
- Cookie notice with a preferences pop-up, mobile menu, live Hong Kong clock
- Back office: sign-in, filters, search, status and notes, CV download (server mode), delete, CSV export
- Keyboard and screen-reader support, reduced-motion support, phone to desktop layouts

## Editing

Edit files in `src/`, then run `npm run build`. Styles and scripts live in
`site/assets/` and need no build step.

## Deploying to GitHub Pages

The live preview is served from the `gh-pages` branch, which holds the contents
of `site/` and nothing else. To publish a change, commit it on `main`, then run
`npm run deploy`. That rebuilds the pages and pushes `site/` to `gh-pages`;
GitHub Pages picks it up within a minute or so.

## Before this goes live for real

- The back-office passcode is a demo gate. Replace it with real accounts.
- Add rate limiting and a spam check to `POST /api/submissions`.
- Fonts (Red Hat Display, Text and Mono; Newsreader) are SIL Open Font License and self-hosted in `site/assets/fonts/`.
- Copy, address and legal text come from the current golden-hero.com. The "Method" section is new wording drawn from the existing service descriptions and needs the company's sign-off.
