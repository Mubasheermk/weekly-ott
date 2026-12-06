import { useMemo, useState, type ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { countBy, lookupRating, normTitle, type RatingInfo, type Title, type WeeklyChart } from "./lib/titles";
import { useUrlState } from "./lib/url";

export interface BingedExtras {
  updated: string;
  source: string;
  trending: { rank: number; title: string; url: string }[];
  anticipated: { rank: number; title: string; url: string }[];
  ratings: Record<string, RatingInfo>;
  kinds: Record<string, string>;
}

const INDIAN_LANGS = new Set(["Hindi", "Telugu", "Tamil", "Malayalam", "Kannada", "Bengali", "Marathi", "Punjabi", "Gujarati", "Bhojpuri", "Urdu", "Oriya", "Assamese", "Haryanvi", "Rajasthani"]);

function downloadCSV(name: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const body = rows.map((r) => r.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export const COLORS = [
  "#ff4d8d", "#ff8a3d", "#ffc83d", "#2ecc71", "#1abc9c", "#3b82f6",
  "#8b5cf6", "#e84393", "#00b894", "#fd79a8", "#0984e3", "#fdcb6e",
];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, 1)).toLocaleString("en-US", {
    month: "long", year: "numeric", timeZone: "UTC",
  });
}

function toBars(obj: Record<string, number>, order?: string[]) {
  const keys = order ?? Object.keys(obj).sort();
  return keys.filter((k) => obj[k] !== undefined).map((k) => ({ name: k, value: obj[k] }));
}

// ---------- Dashboard ----------
function daysSince(iso: string): number {
  return Math.floor((Date.now() - Date.parse(`${iso}T00:00:00Z`)) / 86400000);
}

function Freshness({ label, date, stale }: { label: string; date: string; stale: boolean }) {
  const days = daysSince(date);
  return (
    <div className={`fresh ${stale ? "stale" : "ok"}`}>
      <span>{label}</span>
      <strong>{date}</strong>
      <span className="muted">{days <= 0 ? "today" : `${days} day${days > 1 ? "s" : ""} ago`}</span>
    </div>
  );
}

export function Dashboard({ charts, titles, india, languagesUpdated }: {
  charts: WeeklyChart[]; titles: Title[]; india: IndiaData | null; languagesUpdated: string | null;
}) {
  const latestChart = [...charts].sort((a, b) => b.date.localeCompare(a.date))[0]?.date;
  const withLang = titles.filter((t) => t.languages.length > 0).length;
  const langCounts: Record<string, number> = {};
  for (const t of titles) for (const l of t.languages) langCounts[l] = (langCounts[l] ?? 0) + 1;
  const languageBars = toBars(langCounts).sort((a, b) => b.value - a.value);
  const movies = titles.filter((t) => !t.isSeries).length;
  const platformCounts: Record<string, number> = {};
  for (const t of titles) for (const p of t.platforms) platformCounts[p] = (platformCounts[p] ?? 0) + 1;
  const platforms = toBars(platformCounts).sort((a, b) => b.value - a.value);
  const months = toBars(countBy(titles, (t) => t.month));
  const days = toBars(countBy(titles, (t) => t.day), DAYS);
  const top = [...titles]
    .sort((a, b) => b.weeks - a.weeks || a.bestRank - b.bestRank || a.title.localeCompare(b.title))
    .slice(0, 10);
  const chartsAsc = [...charts].sort((a, b) => a.date.localeCompare(b.date));
  const topPlatforms = platforms.slice(0, 6).map((p) => p.name);
  const shareKeys = [...topPlatforms, "Other"];
  const share = chartsAsc.map((c) => {
    const row: Record<string, number | string> = { name: c.date.slice(5) };
    for (const k of shareKeys) row[k] = 0;
    for (const e of c.entries) {
      const k = topPlatforms.includes(e.platform) ? e.platform : "Other";
      row[k] = (row[k] as number) + 1;
    }
    return row;
  });

  return (
    <>
      <section className="kpis">
        <Kpi cls="k1" label="Weekly charts" value={charts.length} />
        <Kpi cls="k2" label="Unique titles" value={titles.length} />
        <Kpi cls="k3" label="Movies (not series-flagged)" value={movies} />
        <Kpi cls="k4" label="Series (from title)" value={titles.length - movies} />
        <Kpi cls="k5" label="Platforms" value={platforms.length} />
      </section>
      <section className="grid">
        <Card span={12} accent="#64748b" title="Data freshness">
          <div className="fresh-row">
            {latestChart && <Freshness label="Latest Binged chart" date={latestChart} stale={daysSince(latestChart) > 9} />}
            {india && <Freshness label="India OTT data" date={india.updated} stale={daysSince(india.updated) > 9} />}
            {languagesUpdated && <Freshness label="Language data" date={languagesUpdated} stale={daysSince(languagesUpdated) > 9} />}
          </div>
          <p className="note">Turns amber when a source is more than 9 days old. Binged updates every Saturday.</p>
        </Card>
        <Card span={4} accent="#3b82f6" title="Titles by platform">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={platforms} dataKey="value" nameKey="name" innerRadius={55} outerRadius={100} paddingAngle={2}>
                {platforms.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" height={60} iconSize={10} wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
        <Card span={8} accent="#2ecc71" title="Releases by month">
          <BarChartBox data={months} />
        </Card>
        <Card span={12} accent="#8b5cf6" title="Platform share of each weekly chart">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={share} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee8fb" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {shareKeys.map((k, i) => (
                <Bar key={k} dataKey={k} stackId="share" fill={k === "Other" ? "#b8b0c9" : COLORS[i % COLORS.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card span={6} accent="#06b6d4" title={`Languages (${withLang} of ${titles.length} titles)`}>
          {languageBars.length ? <BarChartBox data={languageBars} /> : <p className="muted">No language data yet.</p>}
        </Card>
        <Card span={6} accent="#a855f7" title="Indian vs other languages">
          <BarChartBox data={[
            { name: "Indian languages", value: titles.filter((t) => t.languages.some((l) => INDIAN_LANGS.has(l))).length },
            { name: "Other only", value: titles.filter((t) => t.languages.length > 0 && !t.languages.some((l) => INDIAN_LANGS.has(l))).length },
            { name: "Not listed", value: titles.filter((t) => t.languages.length === 0).length },
          ]} />
        </Card>
        <Card span={6} accent="#ff8a3d" title="Releases by day of week">
          <BarChartBox data={days} />
        </Card>
        <Card span={6} accent="#ffc83d" title="Most-charted titles">
          <ol className="top">
            {top.map((t) => (
              <li key={t.key}>
                <span className="name">{t.title}</span>
                <span className="pill">{t.weeks} wk{t.weeks > 1 ? "s" : ""}</span>
                <span className="pill">#{t.bestRank} best</span>
              </li>
            ))}
          </ol>
        </Card>
      </section>
    </>
  );
}

function Kpi({ cls, label, value }: { cls: string; label: string; value: number }) {
  return (
    <div className={`kpi ${cls}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Card({ span, accent, title, children }: {
  span: number; accent: string; title: string; children: ReactNode;
}) {
  return (
    <div className={`card span-${span}`} style={{ borderTopColor: accent }}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function BarChartBox({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eee8fb" />
        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
        <Tooltip />
        <Bar dataKey="value" name="Titles" radius={[8, 8, 0, 0]}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------- All titles (sortable, filterable) ----------
type SortKey = "title" | "type" | "iso" | "platform" | "weeks" | "bestRank";

export function TitlesTable({ titles, charts }: { titles: Title[]; charts: WeeklyChart[] }) {
  const [q, setQ] = useUrlState("q", "");
  const [selected, setSelected] = useState<Title | null>(null);
  const [platform, setPlatform] = useUrlState("platform", "");
  const [type, setType] = useUrlState("type", "");
  const [sortKey, setSortKey] = useState<SortKey>("iso");
  const [asc, setAsc] = useState(true);

  const platformOptions = useMemo(
    () => [...new Set(titles.flatMap((t) => t.platforms))].sort(),
    [titles],
  );

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = titles.filter(
      (t) =>
        (!needle || t.title.toLowerCase().includes(needle)) &&
        (!platform || t.platforms.includes(platform)) &&
        (!type || (type === "series" ? t.isSeries : !t.isSeries)),
    );
    const value = (t: Title): string | number => {
      switch (sortKey) {
        case "title": return t.title.toLowerCase();
        case "type": return t.isSeries ? "series" : "movie";
        case "iso": return t.iso ?? "9999";
        case "platform": return t.platforms.join(",");
        case "weeks": return t.weeks;
        case "bestRank": return t.bestRank;
      }
    };
    return filtered.sort((a, b) => {
      const va = value(a), vb = value(b);
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return asc ? cmp : -cmp;
    });
  }, [titles, q, platform, type, sortKey, asc]);

  const sortBy = (k: SortKey) => {
    if (k === sortKey) setAsc(!asc);
    else { setSortKey(k); setAsc(true); }
  };
  const arrow = (k: SortKey) => (k === sortKey ? (asc ? " ▲" : " ▼") : "");

  return (
    <div className="card">
      <div className="controls">
        <input type="search" placeholder="Search titles…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="">All platforms</option>
          {platformOptions.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Movies and series</option>
          <option value="movie">Movies (not flagged)</option>
          <option value="series">Series (from title)</option>
        </select>
        <span className="count">{rows.length} of {titles.length}</span>
        <button className="btn" onClick={() => downloadCSV("binged-titles.csv", [
          ["Title", "Type", "Language", "Review", "Released", "Day", "Platform", "Weeks", "Best rank"],
          ...rows.map((t) => [t.title, t.isSeries ? "Series" : "Movie", t.languages.join(", ") || "Not listed", t.rating ?? "",
            t.release, t.day ?? "", t.platforms.join(" / "), t.weeks, t.bestRank]),
        ])}>Export CSV</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th onClick={() => sortBy("title")}>Title{arrow("title")}</th>
              <th onClick={() => sortBy("type")}>Type{arrow("type")}</th>
              <th>Language</th>
              <th>Review</th>
              <th onClick={() => sortBy("iso")}>Released{arrow("iso")}</th>
              <th>Day</th>
              <th onClick={() => sortBy("platform")}>Platform{arrow("platform")}</th>
              <th onClick={() => sortBy("weeks")}>Weeks{arrow("weeks")}</th>
              <th onClick={() => sortBy("bestRank")}>Best rank{arrow("bestRank")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.key} className="clickable" onClick={() => setSelected(t)}>
                <td>{t.title}</td>
                <td><span className={`tag ${t.isSeries ? "series" : "movie"}`}>{t.isSeries ? "Series" : "Movie"}</span></td>
                <td>{t.languages.length ? t.languages.join(", ") : "Not listed"}</td>
                <td>{t.rating ?? "—"}</td>
                <td>{t.release}</td>
                <td>{t.day ?? "—"}</td>
                <td>{t.platforms.join(" / ")}</td>
                <td>{t.weeks}</td>
                <td>{t.bestRank}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && <TitleModal title={selected} charts={charts} onClose={() => setSelected(null)} />}
    </div>
  );
}

// ---------- Title detail ----------
function TitleModal({ title, charts, onClose }: { title: Title; charts: WeeklyChart[]; onClose: () => void }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title.title}</h2>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <div className="tags-row">
          <span className={`tag ${title.isSeries ? "series" : "movie"}`}>{title.isSeries ? "Series" : "Movie"}</span>
          <span className="pill">{title.languages.length ? title.languages.join(", ") : "Language not listed"}</span>
          <span className="pill">Review: {title.rating ?? "not listed"}</span>
          {title.platforms.map((p) => <span key={p} className="pill">{p}</span>)}
        </div>
        <p className="note">
          Released {title.release}{title.day ? ` (${title.day})` : ""} · on {title.weeks} weekly chart{title.weeks > 1 ? "s" : ""}, best rank #{title.bestRank}
        </p>
        <h3>Chart history</h3>
        <RankHistory title={title.title} charts={charts} />
      </div>
    </div>
  );
}

// ---------- Trending and most anticipated (Binged) ----------
export function TrendingView({ extras, titles }: { extras: BingedExtras; titles: Title[] }) {
  const onCharts = useMemo(() => new Set(titles.map((t) => normTitle(t.title))), [titles]);
  const block = (heading: string, items: { rank: number; title: string }[]) => (
    <div className="card span-6" style={{ borderTopColor: "#ff4d8d" }}>
      <h2>{heading}</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Title</th><th>Review</th><th>On our charts</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={`${heading}-${i.rank}`}>
                <td>{i.rank}</td>
                <td>{i.title}</td>
                <td>{lookupRating(extras.ratings, normTitle(i.title)) ?? "—"}</td>
                <td>{onCharts.has(normTitle(i.title)) ? <span className="pill">Yes</span> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
  return (
    <>
      <p className="note">
        Trending and most anticipated lists from Binged, as of {extras.updated}. Review verdicts appear only where Binged shows one.
      </p>
      <div className="grid">
        {block("Trending on Indian OTT this week", extras.trending)}
        {block("Most anticipated", extras.anticipated)}
      </div>
    </>
  );
}

// ---------- Movies grouped by release month ----------
export function MoviesByMonth({ titles }: { titles: Title[] }) {
  const movies = titles.filter((t) => !t.isSeries);
  const groups = new Map<string, Title[]>();
  for (const t of movies) {
    const key = t.month ? monthLabel(t.month) : "Date not listed";
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return (
    <>
      <p className="note">
        Titles without a season or part marker. Some TV series with no marker in the title will appear here too.
      </p>
      {[...groups.entries()].map(([label, items]) => (
        <div className="card month-card" key={label}>
          <h2>{label} <span className="pill">{items.length} titles</span></h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Title</th><th>Language</th><th>Released</th><th>Day</th><th>Platform</th><th>Weeks</th><th>Best rank</th></tr>
              </thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.key}>
                    <td>{t.title}</td><td>{t.languages.length ? t.languages.join(", ") : "Not listed"}</td><td>{t.release}</td><td>{t.day ?? "—"}</td>
                    <td>{t.platforms.join(" / ")}</td><td>{t.weeks}</td><td>{t.bestRank}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </>
  );
}

// ---------- India OTT lists (Ormax / Sacnilk / Netflix India) ----------
export interface IndiaData {
  updated: string;
  sources: { name: string; url: string; note: string }[];
  lists: {
    id: string;
    title: string;
    period: string;
    source: string;
    rows: { rank: number; title: string; language: string; platform: string; viewers: string; weeks?: number }[];
  }[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function IndiaView({ india, titles }: { india: IndiaData; titles: Title[] }) {
  const binged = useMemo(() => new Set(titles.map((t) => norm(t.title))), [titles]);
  return (
    <>
      <p className="note">
        Indian OTT rankings from other sites, shown next to the Binged data. Rows marked <span className="pill">On Binged</span> also appear on a
        Binged weekly chart. Data as of {india.updated}.
      </p>
      <div className="grid">
        {india.lists.map((list) => (
          <div className="card span-6" key={list.id} style={{ borderTopColor: COLORS[list.id.length % COLORS.length] }}>
            <h2>{list.title}</h2>
            <p className="note">{list.period} · {list.source}</p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>Title</th><th>Language</th><th>Platform</th><th>{list.rows[0]?.weeks !== undefined ? "Countries / reach" : "Viewers"}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((r) => (
                    <tr key={`${list.id}-${r.rank}`}>
                      <td>{r.rank}</td>
                      <td>
                        {r.title}{" "}
                        {binged.has(norm(r.title)) && <span className="pill">On Binged</span>}
                      </td>
                      <td>{r.language || "—"}</td>
                      <td>{r.platform}</td>
                      <td>{r.viewers}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Sources</h2>
        <ul className="sources">
          {india.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer">{s.name}</a>
              <span className="muted"> · {s.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

// ---------- Rank history for one title ----------
function RankHistory({ title, charts }: { title: string; charts: WeeklyChart[] }) {
  const key = normTitle(title);
  const history = [...charts]
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((c) => {
      const e = c.entries.find((x) => normTitle(x.title) === key);
      return e ? [{ date: c.date, rank: e.rank }] : [];
    });
  if (!history.length) return <span className="muted">No chart history.</span>;
  return (
    <div className="history-chips">
      {history.map((h) => (
        <span key={h.date} className="pill">{h.date}: #{h.rank}</span>
      ))}
    </div>
  );
}

// ---------- Weekly charts ----------
export function WeeklyChartsView({ charts, titles }: { charts: WeeklyChart[]; titles: Title[] }) {
  const langOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of titles) m.set(normTitle(t.title), t.languages.length ? t.languages.join(", ") : "Not listed");
    return (title: string) => m.get(normTitle(title)) ?? "Not listed";
  }, [titles]);
  const ordered = [...charts].sort((a, b) => b.date.localeCompare(a.date));
  const [date, setDate] = useUrlState("date", ordered[0]?.date ?? "");
  const [cmp, setCmp] = useUrlState("cmp", "");
  const idx = Math.max(0, ordered.findIndex((c) => c.date === date));
  const chart = ordered[idx] ?? ordered[0];
  const prev = ordered[idx + 1];
  const earlier = ordered.slice(idx + 1);

  const compared = ordered.find((c) => c.date === cmp && c.date !== chart?.date);
  const compareRows = (() => {
    if (!chart || !compared) return [];
    const rows = new Map<string, { title: string; a?: number; b?: number }>();
    for (const e of chart.entries) rows.set(normTitle(e.title), { title: e.title, a: e.rank });
    for (const e of compared.entries) {
      const k = normTitle(e.title);
      const cur = rows.get(k);
      if (cur) cur.b = e.rank;
      else rows.set(k, { title: e.title, b: e.rank });
    }
    return [...rows.values()].sort((x, y) => (x.a ?? 99) - (y.a ?? 99) || (x.b ?? 99) - (y.b ?? 99));
  })();

  const movement = (title: string, rank: number): { label: string; cls: string } => {
    const key = normTitle(title);
    if (!prev) return { label: "—", cls: "muted" };
    const prevEntry = prev.entries.find((x) => normTitle(x.title) === key);
    if (!prevEntry) {
      const seenBefore = earlier.some((c) => c.entries.some((x) => normTitle(x.title) === key));
      return seenBefore ? { label: "Back", cls: "back" } : { label: "New", cls: "new" };
    }
    const diff = prevEntry.rank - rank;
    if (diff > 0) return { label: `▲ ${diff}`, cls: "up" };
    if (diff < 0) return { label: `▼ ${-diff}`, cls: "down" };
    return { label: "=", cls: "muted" };
  };

  return (
    <div className="card">
      <div className="controls">
        <select value={chart?.date} onChange={(e) => setDate(e.target.value)}>
          {ordered.map((c) => <option key={c.date} value={c.date}>{c.date}</option>)}
        </select>
        <select value={cmp} onChange={(e) => setCmp(e.target.value)}>
          <option value="">Compare with: none</option>
          {ordered.filter((c) => c.date !== chart?.date).map((c) => <option key={c.date} value={c.date}>{c.date}</option>)}
        </select>
        {chart && (
          <button className="btn" onClick={() => downloadCSV(`binged-chart-${chart.date}.csv`, [
            ["Rank", "Title", "Language", "Released", "Platform", "Movement"],
            ...chart.entries.map((e) => [e.rank, e.title, langOf(e.title), e.release, e.platform, movement(e.title, e.rank).label]),
          ])}>Export CSV</button>
        )}
      </div>
      {chart && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Rank</th><th>Title</th><th>Language</th><th>Released</th><th>Platform</th><th>Movement</th></tr></thead>
            <tbody>
              {chart.entries.map((e) => {
                const m = movement(e.title, e.rank);
                return (
                  <tr key={`${e.rank}-${e.title}`}>
                    <td>{e.rank}</td><td>{e.title}</td><td>{langOf(e.title)}</td><td>{e.release}</td><td>{e.platform}</td>
                    <td><span className={`move ${m.cls}`}>{m.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!prev && chart && <p className="note">Movement starts from the second chart.</p>}
      {compared && (
        <div className="table-wrap compare">
          <h3>{chart?.date} vs {compared.date}</h3>
          <table>
            <thead><tr><th>Title</th><th>{chart?.date}</th><th>{compared.date}</th><th>Status</th></tr></thead>
            <tbody>
              {compareRows.map((r) => (
                <tr key={r.title}>
                  <td>{r.title}</td>
                  <td>{r.a ?? "—"}</td>
                  <td>{r.b ?? "—"}</td>
                  <td>{r.a && r.b ? "On both" : r.a ? `Only on ${chart?.date}` : `Only on ${compared.date}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------- Search across charts and India OTT lists ----------
export function SearchView({ titles, india }: { titles: Title[]; india: IndiaData | null }) {
  const [q, setQ] = useUrlState("sq", "");
  const needle = q.trim().toLowerCase();
  const matchedTitles = needle.length < 2 ? [] : titles.filter((t) => t.title.toLowerCase().includes(needle)).slice(0, 50);
  const indiaRows = needle.length < 2 || !india
    ? []
    : india.lists.flatMap((l) => l.rows.filter((r) => r.title.toLowerCase().includes(needle)).map((r) => ({ list: l.title, ...r })));
  return (
    <>
      <div className="card">
        <div className="controls">
          <input type="search" autoFocus placeholder="Search every title…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {needle.length < 2 && <p className="note">Type at least two letters to search Binged charts and India OTT lists.</p>}
      </div>
      {matchedTitles.length > 0 && (
        <div className="card">
          <h2>Binged charts <span className="pill">{matchedTitles.length} shown</span></h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Title</th><th>Type</th><th>Language</th><th>Released</th><th>Platform</th><th>Weeks</th><th>Best rank</th></tr></thead>
              <tbody>
                {matchedTitles.map((t) => (
                  <tr key={t.key}>
                    <td>{t.title}</td>
                    <td>{t.isSeries ? "Series" : "Movie"}</td>
                    <td>{t.languages.length ? t.languages.join(", ") : "Not listed"}</td>
                    <td>{t.release}</td><td>{t.platforms.join(" / ")}</td><td>{t.weeks}</td><td>{t.bestRank}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {indiaRows.length > 0 && (
        <div className="card">
          <h2>India OTT lists <span className="pill">{indiaRows.length} rows</span></h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>List</th><th>#</th><th>Title</th><th>Language</th><th>Platform</th></tr></thead>
              <tbody>
                {indiaRows.map((r, i) => (
                  <tr key={`${r.list}-${i}`}>
                    <td>{r.list}</td><td>{r.rank}</td><td>{r.title}</td><td>{r.language || "—"}</td><td>{r.platform}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {needle.length >= 2 && matchedTitles.length === 0 && indiaRows.length === 0 && (
        <div className="card"><p className="muted">No matches for “{q}”.</p></div>
      )}
    </>
  );
}

// ---------- Upcoming releases ----------
export interface UpcomingData {
  updated: string;
  source: string;
  items: { title: string; date: string | null; iso: string | null; kind: string; platform: string | null; languages: string[]; genres: string }[];
}

export function UpcomingView({ upcoming }: { upcoming: UpcomingData }) {
  const sorted = [...upcoming.items].sort(
    (a, b) => (a.iso ?? "9999").localeCompare(b.iso ?? "9999") || a.title.localeCompare(b.title),
  );
  return (
    <>
      <p className="note">
        Upcoming on Binged&apos;s streaming-soon list, as of {upcoming.updated}. Titles without a date appear last.
      </p>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Release</th><th>Title</th><th>Type</th><th>Platform</th><th>Language</th><th>Genres</th></tr></thead>
            <tbody>
              {sorted.map((u) => (
                <tr key={u.title}>
                  <td>{u.date ?? "Not listed"}</td>
                  <td>{u.title}</td>
                  <td><span className={`tag ${u.kind === "Series" ? "series" : "movie"}`}>{u.kind}</span></td>
                  <td>{u.platform ?? "Not listed"}</td>
                  <td>{u.languages.length ? u.languages.join(", ") : "Not listed"}</td>
                  <td>{u.genres || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// ---------- Weekly digest ----------
export function DigestView({ charts, upcoming }: { charts: WeeklyChart[]; upcoming: UpcomingData | null }) {
  const ordered = [...charts].sort((a, b) => b.date.localeCompare(a.date));
  const latest = ordered[0];
  const prev = ordered[1];
  if (!latest) return <div className="status">No chart data.</div>;

  const prevRank = (title: string) =>
    prev?.entries.find((x) => normTitle(x.title) === normTitle(title))?.rank;
  const newEntries = prev ? latest.entries.filter((e) => prevRank(e.title) === undefined) : [];
  const climbers = prev
    ? latest.entries
        .map((e) => ({ title: e.title, rank: e.rank, gain: (prevRank(e.title) ?? 0) - e.rank }))
        .filter((x) => prevRank(x.title) !== undefined && x.gain > 0)
        .sort((a, b) => b.gain - a.gain)
        .slice(0, 3)
    : [];
  const today = new Date().toISOString().slice(0, 10);
  const horizon = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const soon = (upcoming?.items ?? [])
    .filter((u) => u.iso && u.iso >= today && u.iso <= horizon)
    .sort((a, b) => (a.iso ?? "").localeCompare(b.iso ?? ""));

  const lines: string[] = [
    `Binged weekly digest, chart of ${latest.date}`,
    "",
    "Top 3 on this chart:",
    ...latest.entries.slice(0, 3).map((e) => `  #${e.rank} ${e.title} (${e.platform})`),
    "",
    prev ? `New this week (${newEntries.length}):` : "New this week: starts from the second chart.",
    ...newEntries.map((e) => `  ${e.title} (${e.platform})`),
    "",
    "Biggest climbers:",
    ...(climbers.length ? climbers.map((c) => `  ${c.title}: up ${c.gain} to #${c.rank}`) : ["  None"]),
    "",
    "Coming in the next 14 days:",
    ...(soon.length ? soon.map((u) => `  ${u.date} ${u.title} (${u.kind})`) : ["  Nothing dated yet"]),
  ];
  const text = lines.join("\n");

  return (
    <div className="card digest">
      <h2>Digest for the chart of {latest.date}</h2>
      <div className="digest-grid">
        <div>
          <h3>Top 3</h3>
          <ol className="top">
            {latest.entries.slice(0, 3).map((e) => <li key={e.rank}><span className="name">{e.title}</span><span className="pill">{e.platform}</span></li>)}
          </ol>
          <h3>New this week {prev && <span className="pill">{newEntries.length}</span>}</h3>
          <ul>{newEntries.length ? newEntries.map((e) => <li key={e.title}>{e.title}</li>) : <li className="muted">None</li>}</ul>
        </div>
        <div>
          <h3>Biggest climbers</h3>
          <ul>{climbers.length ? climbers.map((c) => <li key={c.title}>{c.title}: up {c.gain} to #{c.rank}</li>) : <li className="muted">None</li>}</ul>
          <h3>Coming in the next 14 days</h3>
          <ul>{soon.length ? soon.map((u) => <li key={u.title}>{u.date}: {u.title}</li>) : <li className="muted">Nothing dated yet</li>}</ul>
        </div>
      </div>
      <h3>Plain text, for email or chat</h3>
      <textarea readOnly rows={12} value={text} className="digest-text" />
      <button className="btn" onClick={() => navigator.clipboard?.writeText(text)}>Copy text</button>
    </div>
  );
}

// ---------- Now in cinemas (Indian language films) ----------
export interface CinemaData {
  updated: string;
  note: string;
  sources: { name: string; url: string; note: string }[];
  films: { title: string; language: string; release: string; director: string; cast: string; note: string }[];
}

export function CinemasView({ cinemas }: { cinemas: CinemaData }) {
  const groups = new Map<string, CinemaData["films"]>();
  for (const f of cinemas.films) groups.set(f.language, [...(groups.get(f.language) ?? []), f]);
  return (
    <>
      <p className="note">{cinemas.note} Data as of {cinemas.updated}.</p>
      <div className="grid">
        {[...groups.entries()].map(([lang, films]) => (
          <div className="card span-6" key={lang} style={{ borderTopColor: COLORS[lang.length % COLORS.length] }}>
            <h2>{lang} <span className="pill">{films.length} film{films.length > 1 ? "s" : ""}</span></h2>
            <ul className="cinema-list">
              {films.map((f) => (
                <li key={f.title}>
                  <strong>{f.title}</strong> <span className="muted">· {f.release}</span>
                  {f.director && <div className="muted">Director: {f.director}</div>}
                  {f.cast && <div className="muted">Cast: {f.cast}</div>}
                  {f.note && <div>{f.note}</div>}
                  <div>
                    <a href={`https://www.google.com/search?q=${encodeURIComponent(`${f.title} showtimes near me`)}`} target="_blank" rel="noreferrer">Find US showtimes for “{f.title}”</a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Sources</h2>
        <ul className="sources">
          {cinemas.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer">{s.name}</a>
              <span className="muted"> · {s.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
