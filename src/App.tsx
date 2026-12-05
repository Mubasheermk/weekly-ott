import { useEffect, useMemo, useState } from "react";
import { buildTitles, type WeeklyChart } from "./lib/titles";
import { useUrlState } from "./lib/url";
import {
  Dashboard, DigestView, IndiaView, MoviesByMonth, SearchView, TitlesTable, TrendingView, UpcomingView, WeeklyChartsView,
  type BingedExtras, type CinemaData, type IndiaData, type UpcomingData, CinemasView,
} from "./views";

interface Meta {
  lastChecked: string;
  latestChart: string;
  chartCount: number;
}

type Tab = "dashboard" | "titles" | "movies" | "charts" | "india" | "upcoming" | "trending" | "cinemas" | "digest" | "search";
const TABS: { id: Tab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "titles", label: "All titles" },
  { id: "movies", label: "Movies by month" },
  { id: "charts", label: "Weekly charts" },
  { id: "india", label: "India OTT" },
  { id: "upcoming", label: "Upcoming" },
  { id: "trending", label: "Trending" },
  { id: "cinemas", label: "In cinemas" },
  { id: "digest", label: "Digest" },
  { id: "search", label: "Search" },
];

const BASE = import.meta.env.BASE_URL;

export default function App() {
  const [charts, setCharts] = useState<WeeklyChart[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useUrlState<Tab>("tab", "dashboard");
  const [india, setIndia] = useState<IndiaData | null>(null);
  const [languages, setLanguages] = useState<Record<string, string[]>>({});
  const [languagesUpdated, setLanguagesUpdated] = useState<string | null>(null);
  const [upcoming, setUpcoming] = useState<UpcomingData | null>(null);
  const [extras, setExtras] = useState<BingedExtras | null>(null);
  const [cinemas, setCinemas] = useState<CinemaData | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`${BASE}data/charts.json`).then((r) => {
        if (!r.ok) throw new Error(`charts.json: HTTP ${r.status}`);
        return r.json() as Promise<WeeklyChart[]>;
      }),
      fetch(`${BASE}data/meta.json`).then((r) => {
        if (!r.ok) throw new Error(`meta.json: HTTP ${r.status}`);
        return r.json() as Promise<Meta>;
      }),
    ])
      .then(([c, m]) => {
        setCharts(c);
        setMeta(m);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    fetch(`${BASE}data/languages.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setLanguages(d?.titles ?? {});
        setLanguagesUpdated(d?.updated ?? null);
      })
      .catch(() => setLanguages({}));
    fetch(`${BASE}data/cinemas.json`)
      .then((r) => (r.ok ? (r.json() as Promise<CinemaData>) : null))
      .then((d) => setCinemas(d))
      .catch(() => setCinemas(null));
    fetch(`${BASE}data/binged-extras.json`)
      .then((r) => (r.ok ? (r.json() as Promise<BingedExtras>) : null))
      .then((d) => setExtras(d))
      .catch(() => setExtras(null));
    fetch(`${BASE}data/upcoming.json`)
      .then((r) => (r.ok ? (r.json() as Promise<UpcomingData>) : null))
      .then((d) => setUpcoming(d))
      .catch(() => setUpcoming(null));
    fetch(`${BASE}data/india-ott.json`)
      .then((r) => (r.ok ? (r.json() as Promise<IndiaData>) : null))
      .then((d) => setIndia(d))
      .catch(() => setIndia(null));
  }, []);

  const titles = useMemo(
    () =>
      charts
        ? buildTitles(charts, {
            languages,
            kinds: extras?.kinds ?? {},
            ratings: extras?.ratings ?? {},
          })
        : [],
    [charts, languages, extras],
  );

  if (error) return <div className="status">Could not load data. {error}</div>;
  if (!charts) return <div className="status">Loading…</div>;

  return (
    <>
      <header>
        <h1>Weekly OTT · 2026</h1>
        <p>
          Binged Top 10 Picks, weekly charts from {charts[0]?.date} to {meta?.latestChart ?? charts[charts.length - 1]?.date}.
          Platforms are inferred from logos. Languages come from Binged title pages where listed; ratings are not listed on Binged.
        </p>
        <nav>
          <button className="btn copy-link" onClick={() => navigator.clipboard?.writeText(window.location.href)}>Copy link</button>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? "active" : ""}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {tab === "dashboard" && <Dashboard charts={charts} titles={titles} india={india} languagesUpdated={languagesUpdated} />}
        {tab === "titles" && <TitlesTable titles={titles} charts={charts} />}
        {tab === "movies" && <MoviesByMonth titles={titles} />}
        {tab === "charts" && <WeeklyChartsView charts={charts} titles={titles} />}
        {tab === "upcoming" &&
          (upcoming ? <UpcomingView upcoming={upcoming} /> : <div className="status">Upcoming data not available.</div>)}
        {tab === "trending" &&
          (extras ? <TrendingView extras={extras} titles={titles} /> : <div className="status">Trending data not available.</div>)}
        {tab === "cinemas" &&
          (cinemas ? <CinemasView cinemas={cinemas} /> : <div className="status">Cinema data not available.</div>)}
        {tab === "digest" && <DigestView charts={charts} upcoming={upcoming} />}
        {tab === "search" && <SearchView titles={titles} india={india} />}
        {tab === "india" &&
          (india ? <IndiaView india={india} titles={titles} /> : <div className="status">India OTT data not available.</div>)}
      </main>
      <footer>
        {meta && <>Last checked {meta.lastChecked} · {meta.chartCount} weekly charts · </>}
        Data from binged.com. Updated every Saturday.
      </footer>
    </>
  );
}
