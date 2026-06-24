# Specmark — lightweight, self-hosted fork

A web app for annotating Markdown with highlights and inline comments, then
exporting that feedback as clean Markdown to paste back to an LLM coding agent.

This is a fork of [jlbrooks/specmark](https://github.com/jlbrooks/specmark)
trimmed down to a **fully local, zero-telemetry, single static bundle**:

- **Removed** the Umami analytics tracker — no script injection, no events.
- **Removed** the share-code backend (the Cloudflare Worker + `/api/share`
  fetches) and its UI.
- **Removed** the Google Fonts fetch (now a system monospace stack), the Docs/
  CLI views, and the Cloudflare/SEO deploy artifacts.

The result has **no backend and makes no external network calls**. Everything —
your markdown, annotations, and export settings — lives in the browser's
`localStorage`/`sessionStorage`. It builds to a static `dist/` you can serve
from any file server.

## What it does

1. Paste a Markdown document.
2. Switch to Review mode, select any passage, and attach a comment.
3. **Copy All** exports every annotation as Markdown — each one a blockquote of
   the selected passage followed by your comment, separated by `---` — ready to
   paste straight back to your agent.

Annotations persist in `localStorage` keyed by a hash of the content, so
reopening the same document restores them. `localStorage` is per-origin, so pick
one URL and stick with it.

### Seeding content from a URL (no server involved)

- `?md=<url-encoded-markdown>`
- `?markdown=<base64-encoded-markdown>`

## Tech stack

- React 19 + Vite 7
- Tailwind CSS v4 + @tailwindcss/typography
- react-markdown + remark-gfm

## Develop

```bash
npm install      # global ignore-scripts? use: npm install --ignore-scripts=false
npm run dev      # http://localhost:5173
```

## Build & self-host

```bash
npm run build    # outputs a static dist/
```

Serve `dist/` with any static file server (Caddy, nginx, `python -m http.server`,
…). The app is a single route and uses query params, so no rewrite rules are
required; an SPA fallback to `index.html` is harmless if you add one.

### Example: Caddy (bound to a private/Tailscale interface)

```caddy
http://:80 {
    bind <your-tailnet-ip>
    root * /path/to/specmark/dist
    encode gzip
    try_files {path} /index.html
    file_server
}
```

`redeploy.sh` rebuilds the bundle and asserts that no telemetry or external
references (`specmark.dev`, Google Fonts, Umami, `/api/share`) leaked into
`dist/`.

## Credit

Forked from [jlbrooks/specmark](https://github.com/jlbrooks/specmark). Upstream
has no `LICENSE` file (all rights reserved by default); this fork is maintained
for internal/personal use.
