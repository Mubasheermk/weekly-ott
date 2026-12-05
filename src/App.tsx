import { useEffect, useMemo, useState } from "react";
import { buildTitles, type WeeklyChart } from "./lib/titles";
import { Dashboard, MoviesByMonth, TitlesTable, WeeklyChartsView } from "./views";

interface Meta {
  lastChecked: string;
  latestChart: string;
  chartCount: number;
}

type Tab = "dashboard" | "titles" | "movies" | "charts";
const TABS: { id: Tab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "titles", label: "All titles" },
  { id: "movies", label: "Movies by month" },
  { id: "charts", label: "Weekly charts" },
];

const BASE = import.meta.env.BASE_URL;

export default function App() {
  const [charts, setCharts] = useState<WeeklyChart[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");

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
  }, []);

  const titles = useMemo(() => (charts ? buildTitles(charts) : []), [charts]);

  if (error) return <div className="status">Could not load data. {error}</div>;
  if (!charts) return <div className="status">Loading…</div>;

  return (
    <>
      <header>
        <h1>Weekly OTT · 2026</h1>
        <p>
          Binged Top 10 Picks, weekly charts from {charts[0]?.date} to {meta?.latestChart ?? charts[charts.length - 1]?.date}.
          Platforms are inferred from logos. Language and rating are not listed on Binged.
        </p>
        <nav>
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
        {tab === "dashboard" && <Dashboard charts={charts} titles={titles} />}
        {tab === "titles" && <TitlesTable titles={titles} />}
        {tab === "movies" && <MoviesByMonth titles={titles} />}
        {tab === "charts" && <WeeklyChartsView charts={charts} />}
      </main>
      <footer>
        {meta && <>Last checked {meta.lastChecked} · {meta.chartCount} weekly charts · </>}
        Data from binged.com. Updated every Saturday.
      </footer>
    </>
  );
}
