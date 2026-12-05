// Adds one or more weekly charts to public/data/charts.json and refreshes meta.json.
//
// Usage:
//   node scripts/add-chart.mjs new-charts.json
//
// new-charts.json is either a single chart or an array of charts:
//   { "date": "2026-12-11", "entries": [ { "rank": 1, "title": "...", "release": "10 Dec 2026", "platform": "Netflix" }, ... ] }
//
// Charts whose date already exists are skipped, so re-running is safe.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const chartsPath = join(root, "public", "data", "charts.json");
const metaPath = join(root, "public", "data", "meta.json");

const input = process.argv[2];
if (!input) {
  console.error("Usage: node scripts/add-chart.mjs <new-charts.json>");
  process.exit(1);
}

const incoming = JSON.parse(readFileSync(input, "utf8"));
const newCharts = Array.isArray(incoming) ? incoming : [incoming];

function validate(chart) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(chart.date)) throw new Error(`bad date: ${chart.date}`);
  if (!Array.isArray(chart.entries) || chart.entries.length === 0) {
    throw new Error(`chart ${chart.date} has no entries`);
  }
  for (const e of chart.entries) {
    if (!Number.isInteger(e.rank) || !e.title || !e.release || !e.platform) {
      throw new Error(`chart ${chart.date}: incomplete entry ${JSON.stringify(e)}`);
    }
  }
}

const charts = JSON.parse(readFileSync(chartsPath, "utf8"));
const existing = new Set(charts.map((c) => c.date));
let added = 0;
for (const chart of newCharts) {
  validate(chart);
  if (existing.has(chart.date)) {
    console.log(`skip ${chart.date}: already present`);
    continue;
  }
  charts.push({ date: chart.date, entries: chart.entries });
  existing.add(chart.date);
  added++;
  console.log(`added ${chart.date} (${chart.entries.length} entries)`);
}

charts.sort((a, b) => a.date.localeCompare(b.date));
writeFileSync(chartsPath, JSON.stringify(charts, null, 1) + "\n");

const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  metaPath,
  JSON.stringify(
    { lastChecked: today, latestChart: charts.at(-1).date, chartCount: charts.length },
    null,
    2,
  ) + "\n",
);

console.log(`done: ${added} added, ${charts.length} charts total, latest ${charts.at(-1).date}`);
