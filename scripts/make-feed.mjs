// Writes public/feed.xml (RSS 2.0) from the weekly charts and upcoming list.
// Runs before every build, so the feed updates whenever the site is deployed.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = "https://mubasheermk.github.io/weekly-ott/";
const charts = JSON.parse(readFileSync(join(root, "public/data/charts.json"), "utf8"));
const upcoming = JSON.parse(readFileSync(join(root, "public/data/upcoming.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rfc822 = (iso) => new Date(`${iso}T12:00:00Z`).toUTCString();

const items = [...charts]
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 8)
  .map((c) => {
    const lines = c.entries.map((e) => `#${e.rank} ${e.title} (${e.platform}, ${e.release})`).join("\n");
    return `<item>
  <title>Binged Top 10 Picks: chart of ${esc(c.date)}</title>
  <link>${site}</link>
  <guid isPermaLink="false">binged-chart-${c.date}</guid>
  <pubDate>${rfc822(c.date)}</pubDate>
  <description>${esc(lines)}</description>
</item>`;
  });

const soon = upcoming.items.filter((u) => u.iso).sort((a, b) => a.iso.localeCompare(b.iso));
if (soon.length) {
  items.unshift(`<item>
  <title>Coming on streaming: ${soon.length} dated releases</title>
  <link>${site}</link>
  <guid isPermaLink="false">upcoming-${upcoming.updated}</guid>
  <pubDate>${rfc822(upcoming.updated)}</pubDate>
  <description>${esc(soon.map((u) => `${u.date}: ${u.title} (${u.kind}${u.platform ? ", " + u.platform : ""})`).join("\n"))}</description>
</item>`);
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>Weekly OTT: Binged Top 10 Picks 2026</title>
  <link>${site}</link>
  <description>Weekly Binged Top 10 Picks for the Weekend, and upcoming streaming releases.</description>
  <language>en-us</language>
${items.join("\n")}
</channel>
</rss>
`;
writeFileSync(join(root, "public/feed.xml"), xml);
console.log(`feed.xml written with ${items.length} items`);
