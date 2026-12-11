# nowisar.github.io

Personal write-up site, served by GitHub Pages from the repo root.

## Structure

```
index.html                     home / post list / about teaser
about.html                     about page (bio, focus areas, recognition)
posts/<slug>.html              one file per post
assets/img/portrait.jpg        profile photo (600x750)
assets/style.css               theme (dark technical)
assets/site.js                 copy buttons + resolver demo controller
assets/demo-worker.js          isolated port of Chart.js' addScopes walk
.nojekyll                      serve files as-is (no Jekyll build)
```

## Adding a post

1. Copy `posts/chartjs-cyclic-fallback.html` to `posts/<slug>.html`.
2. Replace the title, deck, byline, TOC and body. Keep the `<header>`, `<footer>` and script tags.
3. Add a `.post-card` entry to `index.html`.
4. Commit and push to `main`. Pages redeploys in about a minute.

## Local preview

```sh
python3 -m http.server 8000
# http://localhost:8000
```

Use a server, not `file://` — the demo worker is fetched from `/assets/demo-worker.js`.

## Deployment

GitHub Pages, source = `main` branch, `/` root. No build step, no dependencies, no trackers.
