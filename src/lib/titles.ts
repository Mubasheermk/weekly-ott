export interface Entry {
  rank: number;
  title: string;
  release: string; // as shown on Binged, e.g. "03 Dec 2026" or "Not listed"
  platform: string;
}

export interface WeeklyChart {
  date: string; // ISO yyyy-mm-dd of the chart
  entries: Entry[];
}

export interface Title {
  key: string;
  title: string;
  release: string;
  iso: string | null; // yyyy-mm-dd, null when not listed
  month: string | null; // yyyy-mm
  day: string | null; // Monday, Tuesday, ...
  platforms: string[];
  weeks: number; // number of weekly charts it appeared on
  bestRank: number;
  chartDates: string[];
  isSeries: boolean;
  languages: string[]; // from Binged; empty when not listed
}

const MONTHS: Record<string, string> = {
  Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
  Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
};

// Binged release strings look like "03 Dec 2026"
export function parseRelease(s: string): { iso: string; month: string; day: string } | null {
  const m = /^(\d{2}) ([A-Za-z]{3}) (\d{4})$/.exec(s.trim());
  if (!m || !MONTHS[m[2]]) return null;
  const iso = `${m[3]}-${MONTHS[m[2]]}-${m[1]}`;
  const weekday = new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
  return { iso, month: iso.slice(0, 7), day: weekday };
}

// Titles with a season or part marker are treated as series; everything else as movies
const SERIES_RE = /\b(Season|S\d+)\b|\bPart \d\b|\bSeries\b/i;

export function normTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function buildTitles(
  charts: WeeklyChart[],
  languages: Record<string, string[]> = {},
): Title[] {
  const groups = new Map<string, Title>();
  for (const chart of charts) {
    for (const e of chart.entries) {
      const key = `${e.title.toLowerCase().replace(/[^a-z0-9]/g, "")}|${e.release}`;
      let t = groups.get(key);
      if (!t) {
        const parsed = parseRelease(e.release);
        t = {
          key,
          title: e.title,
          release: e.release,
          iso: parsed?.iso ?? null,
          month: parsed?.month ?? null,
          day: parsed?.day ?? null,
          platforms: [],
          weeks: 0,
          bestRank: e.rank,
          chartDates: [],
          isSeries: SERIES_RE.test(e.title),
          languages: languages[normTitle(e.title)] ?? [],
        };
        groups.set(key, t);
      }
      if (!t.platforms.includes(e.platform)) t.platforms.push(e.platform);
      if (!t.chartDates.includes(chart.date)) {
        t.chartDates.push(chart.date);
        t.weeks += 1;
      }
      t.bestRank = Math.min(t.bestRank, e.rank);
    }
  }
  return [...groups.values()].sort(
    (a, b) =>
      (a.iso ?? "9999").localeCompare(b.iso ?? "9999") || a.title.localeCompare(b.title),
  );
}

export function countBy<T>(items: T[], pick: (x: T) => string | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of items) {
    const k = pick(item);
    if (k) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}
