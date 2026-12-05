# Weekly OTT

A dashboard of Binged's weekly "Top 10 Picks for the Weekend" charts for 2026. Built with Vite, React, TypeScript and Recharts.

Live site: https://mubasheermk.github.io/weekly-ott/

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173/weekly-ott/
npm run build      # type-checks and builds to dist/
```

## Data

All data lives in `public/data/`:

- `charts.json`: every weekly chart, with the rank, title, release date and platform for each entry.
- `meta.json`: last check date, latest chart date and chart count.

The app derives unique titles, platform counts, months and weekdays from `charts.json`, so only the chart list needs updating.

### Adding a new weekly chart

Put the new chart in a JSON file and run:

```bash
node scripts/add-chart.mjs new-chart.json
```

Format:

```json
{ "date": "2026-12-11", "entries": [
  { "rank": 1, "title": "Example", "release": "10 Dec 2026", "platform": "Netflix" }
] }
```

Charts whose date is already in the file are skipped.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes it to GitHub Pages. The Pages source must be set to **GitHub Actions** in the repository settings.

## Caveats

- Platforms are inferred from logo images on Binged, not printed text.
- Language and rating are not shown on Binged's pages, so the app does not show them.
- "Series" is inferred from "Season" or "Part" in the title, so some series will show as movies.
