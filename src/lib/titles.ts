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
  kind: "Film" | "Series" | null; // from Binged where known
  rating: string | null; // Binged review verdict where known
}

export interface RatingInfo { rating: string; kind: string; genre: string; label: string; url: string }

export interface TitleInfo {
  languages: Record<string, string[]>;
  kinds: Record<string, string>;
  ratings: Record<string, RatingInfo>;
}

// Looks up a review verdict by normalized title. Some review slugs are longer than the title, so allow a prefix match.
export function lookupRating(ratings: Record<string, RatingInfo>, key: string): string | null {
  if (ratings[key]) return ratings[key].rating;
  if (key.length >= 6) {
    for (const k of Object.keys(ratings)) {
      if (k.length >= 6 && (key.startsWith(k) || k.startsWith(key))) return ratings[k].rating;
    }
  }
  return null;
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

export function buildTitles(charts: WeeklyChart[], info?: TitleInfo): Title[] {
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
          languages: info?.languages[normTitle(e.title)] ?? [],
          kind: (info?.kinds[normTitle(e.title)] as Title["kind"]) ?? null,
          rating: info ? lookupRating(info.ratings, normTitle(e.title)) : null,
        };
        // Binged's own type label wins over the title-based guess
        if (t.kind) t.isSeries = t.kind === "Series";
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
