import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import { API_BASE } from "../utils/api";

// ---------------- Types ----------------
type MetaItem = { symbol: string; sector: string };

type ParsedRow = {
  date: string; // YYYY-MM-DD
  close: number;
  high: number;
  low: number;
  open: number;
  volume: number;
};

type Stats = {
  latest: ParsedRow;
  pctChange: number;
  momentum: number;
  volatility: number;
  avgVolume: number;
  grade: "A" | "B" | "C";
  closes: number[];
  volumes: number[];
  rows: ParsedRow[];
};

type DataEntry = {
  loading: boolean;
  error?: string | null;
  stats?: Stats | null;
};

// ---------------- Helpers ----------------
function parseNumberSafe(v?: string): number {
  if (v == null || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function computeStats(rows: ParsedRow[]): Stats | null {
  if (!rows || rows.length === 0) return null;
  const n = rows.length;
  const closes = rows.map((r) => r.close).filter((v) => Number.isFinite(v));
  const volumes = rows.map((r) => r.volume || 0);

  const latest = rows[n - 1];
  const prev = rows[n - 2] || rows[n - 1];
  const pctChange = ((latest.close - prev.close) / (prev.close || 1)) * 100;

  const firstClose = closes[0] || latest.close;
  const momentum = ((latest.close - firstClose) / (firstClose || 1)) * 100;

  const mean = closes.reduce((a, b) => a + b, 0) / (closes.length || 1);
  const variance =
    closes.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) /
    (closes.length || 1);
  const volatility = Math.sqrt(variance);

  const avgVolume = volumes.reduce((a, b) => a + b, 0) / (volumes.length || 1);

  let score = 0;
  if (momentum > 5) score += 2;
  else if (momentum > 0) score += 1;
  if (volatility < mean * 0.02) score += 2;
  else if (volatility < mean * 0.05) score += 1;
  if (avgVolume > 1000) score += 1;
  if (avgVolume === 0) {
    if (score >= 3) score = 3;
  }

  let grade: "A" | "B" | "C" = "C";
  if (score >= 4) grade = "A";
  else if (score >= 2) grade = "B";
  else grade = "C";

  return {
    latest,
    pctChange,
    momentum,
    volatility,
    avgVolume,
    grade,
    closes,
    volumes,
    rows,
  };
}

function formatNumberShort(v: number) {
  if (!Number.isFinite(v)) return "—";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(2)}K`;
  return v.toFixed(0);
}

// ---------------- CSV parsing (robust) ----------------
// --- paste/replace this function in your TSX file ---
function parseStockCSV(text: string): ParsedRow[] {
  // quick HTML detection (common symptom: SPA served instead of CSV)
  const trimmed = text.trimStart();
  if (
    trimmed.startsWith("<!doctype") ||
    trimmed.startsWith("<html") ||
    trimmed.startsWith("<!DOCTYPE")
  ) {
    throw new Error(
      "CSV fetch returned HTML (likely the app shell). Check your server/static route or dev proxy."
    );
  }

  const lines = text.split(/\r?\n/).map((l) => l.replace(/\r/g, ""));
  if (!lines.length) return [];

  // remove BOM
  if (lines[0] && lines[0].charCodeAt(0) === 0xfeff)
    lines[0] = lines[0].slice(1);

  const dateRegex = /^\s*\d{4}-\d{2}-\d{2}\b/; // start with YYYY-MM-DD

  // helpers: column name synonyms
  const synonyms: Record<string, string[]> = {
    date: ["date", "Date", "Date.", "timestamp"],
    close: ["close", "Close", "Close*", "Close("],
    high: ["high", "High"],
    low: ["low", "Low"],
    open: ["open", "Open"],
    volume: ["volume", "Volume", "vol", "Vol"],
  };

  function tokenToKey(tok: string): string | null {
    if (!tok) return null;
    const cleaned = tok
      .trim()
      .replace(/[^a-zA-Z0-9]/g, "")
      .toLowerCase();
    for (const key of Object.keys(synonyms)) {
      for (const syn of synonyms[key]) {
        if (syn.toLowerCase().replace(/[^a-z0-9]/g, "") === cleaned) return key;
      }
    }
    return null;
  }

  function splitCSVLine(line: string): string[] {
    // basic split — assumes no complex quoted commas (if you have quoted fields, switch to PapaParse).
    const parts = line.split(",").map((p) => p.trim());
    return parts;
  }

  // 1) Find a header row (one that mentions close/high/low/open/volume/date) anywhere.
  let headerIndex = -1;
  let headerTokens: string[] | null = null;
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i].trim();
    if (!ln) continue;
    const toks = splitCSVLine(ln);
    // If many tokens match synonyms -> treat as header
    const matched = toks.map((t) => tokenToKey(t)).filter(Boolean) as string[];
    if (matched.length >= 3) {
      // header if 3+ columns recognized (tunable)
      headerIndex = i;
      headerTokens = toks;
      break;
    }
    // Also treat a line that literally contains "Price,Close,High,Low,Open,Volume"
    const joined = toks.join(",").toLowerCase();
    if (joined.includes("price") && joined.includes("close")) {
      headerIndex = i;
      headerTokens = toks;
      break;
    }
  }

  // 2) If header found — build index map
  let colIdx: Partial<Record<keyof ParsedRow, number>> = {};
  if (headerTokens) {
    headerTokens.forEach((tok, idx) => {
      const key = tokenToKey(tok);
      if (key) colIdx[key as keyof ParsedRow] = idx;
    });
  }

  // 3) Determine start-of-data row
  let dataStart = -1;
  if (headerIndex !== -1) {
    dataStart = headerIndex + 1;
  } else {
    // find first line with date-like cell anywhere
    for (let i = 0; i < lines.length; i++) {
      if (dateRegex.test(lines[i])) {
        dataStart = i;
        break;
      }
      const toks = splitCSVLine(lines[i]);
      if (toks.some((t) => dateRegex.test(t))) {
        dataStart = i;
        break;
      }
    }
  }
  if (dataStart === -1) {
    // nothing looks like data
    return [];
  }

  // 4) If we didn't have a header mapping, and token count matches 6, assume default order
  const assumeDefaultOrder = Object.keys(colIdx).length < 3;

  const parsed: ParsedRow[] = [];
  for (let i = dataStart; i < lines.length; i++) {
    let ln = lines[i].trim();
    if (!ln) continue;
    const toks = splitCSVLine(ln);
    // skip lines that are clearly non-data (like "Ticker,DLF.NS,...", "Date,,,,,")
    const firstTok = toks[0] || "";
    if (!firstTok) continue;
    if (/^ticker\b/i.test(firstTok)) continue;
    if (/^date\s*[,]*$/i.test(firstTok) && toks.slice(1).every((x) => x === ""))
      continue;

    // find which token is date (prefer token 0)
    let dateTokIndex = -1;
    if (dateRegex.test(toks[0])) dateTokIndex = 0;
    else {
      for (let j = 0; j < toks.length; j++) {
        if (dateRegex.test(toks[j])) {
          dateTokIndex = j;
          break;
        }
      }
    }
    if (dateTokIndex === -1) {
      // not a data row (skip)
      continue;
    }

    // If header mapping exists, use it; otherwise assume standard order with date at dateTokIndex and others after/before
    let date = toks[dateTokIndex];

    // map using indices from header if available
    const getVal = (key: string) => {
      const idx = (colIdx as any)[key];
      if (typeof idx === "number" && idx < toks.length) return toks[idx];
      return undefined;
    };

    let closeS = getVal("close");
    let highS = getVal("high");
    let lowS = getVal("low");
    let openS = getVal("open");
    let volS = getVal("volume");

    if (assumeDefaultOrder) {
      // assume order date,close,high,low,open,volume or possibly date,Close,...
      // try to pick tokens relative to dateTokIndex
      closeS = closeS ?? toks[dateTokIndex + 1];
      highS = highS ?? toks[dateTokIndex + 2];
      lowS = lowS ?? toks[dateTokIndex + 3];
      openS = openS ?? toks[dateTokIndex + 4];
      volS = volS ?? toks[dateTokIndex + 5];
      // also handle case where date was at index 1 (if leading empty)
      if (!closeS && toks.length >= 6 && dateTokIndex !== 0) {
        // fallback to first 6 tokens
        closeS = closeS ?? toks[1];
        highS = highS ?? toks[2];
        lowS = lowS ?? toks[3];
        openS = openS ?? toks[4];
        volS = volS ?? toks[5];
      }
    }

    // Clean numeric strings: some CSVs contain things like 'EURINR=X' in header rows we skip earlier
    const close = parseNumberSafe(
      String(closeS ?? "").replace(/[^0-9.+-eE]/g, "")
    );
    const high = parseNumberSafe(
      String(highS ?? "").replace(/[^0-9.+-eE]/g, "")
    );
    const low = parseNumberSafe(String(lowS ?? "").replace(/[^0-9.+-eE]/g, ""));
    const open = parseNumberSafe(
      String(openS ?? "").replace(/[^0-9.+-eE]/g, "")
    );
    const volume = parseNumberSafe(
      String(volS ?? "").replace(/[^0-9.+-eE]/g, "")
    );

    // final basic validation: date present and at least one numeric value
    if (
      !date ||
      (!Number.isFinite(close) &&
        !Number.isFinite(high) &&
        !Number.isFinite(low))
    ) {
      continue;
    }

    parsed.push({
      date,
      close,
      high,
      low,
      open,
      volume,
    });
  }

  return parsed;
}

// ---------------- small render subcomponents ----------------
function Sparkline({
  values = [],
  width = 300,
  height = 48,
}: {
  values?: number[];
  width?: number;
  height?: number;
}) {
  if (!values || values.length === 0)
    return <div className="w-full h-12 text-xs text-gray-400">no data</div>;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = width / Math.max(1, values.length - 1);

  const poly = values
    .map((v, i) => {
      const x = i * stepX;
      const y = height - ((v - min) / range) * height;
      return `${x} ${y}`;
    })
    .join(",");

  const first = values[0];
  const last = values[values.length - 1];
  const changePct = ((last - first) / (first || 1)) * 100;
  const strokeClass = changePct >= 0 ? "stroke-green-600" : "stroke-red-600";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-12">
      <polyline
        points={poly}
        fill="none"
        strokeWidth={1.5}
        className={`${strokeClass}`}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MiniVolume({ volumes = [] }: { volumes?: number[] }) {
  if (!volumes || volumes.length === 0)
    return <div className="w-full h-6 text-xs text-gray-400">no vol</div>;
  const width = 300;
  const height = 24;
  const max = Math.max(...volumes) || 1;
  const barW = width / volumes.length;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-6">
      {volumes.map((v, i) => {
        const h = (v / max) * height;
        const x = i * barW;
        return (
          <rect
            key={i}
            x={x + 0.5}
            y={height - h}
            width={Math.max(1, barW - 1)}
            height={h}
            className="fill-gray-400"
          />
        );
      })}
    </svg>
  );
}

// ---------------- Candlestick chart (responsive SVG) ----------------
function CandleChart({
  rows,
  height = 256,
  padding = 16,
}: {
  rows: ParsedRow[];
  height?: number;
  padding?: number;
}) {
  if (!rows || rows.length === 0)
    return <div className="w-full h-64 text-xs text-gray-400">no data</div>;

  const highs = rows.map((r) => r.high).filter((v) => Number.isFinite(v));
  const lows = rows.map((r) => r.low).filter((v) => Number.isFinite(v));
  const maxHigh = Math.max(...highs);
  const minLow = Math.min(...lows);
  const range = maxHigh - minLow || 1;

  const width = Math.max(320, rows.length * 6 + padding * 2);
  const stepX = (width - padding * 2) / Math.max(1, rows.length - 1);
  const bodyWidth = Math.max(2, stepX * 0.6);

  function yScale(v: number) {
    const clamped = Math.min(maxHigh, Math.max(minLow, v));
    const t = (clamped - minLow) / range;
    return height - padding - t * (height - padding * 2);
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-64">
      {/* y gridlines */}
      {Array.from({ length: 5 }).map((_, idx) => {
        const y = padding + ((height - padding * 2) * idx) / 4;
        return (
          <line
            key={idx}
            x1={0}
            x2={width}
            y1={y}
            y2={y}
            className="stroke-gray-200"
            strokeWidth={1}
          />
        );
      })}

      {rows.map((r, i) => {
        const x = padding + i * stepX;
        const yHigh = yScale(r.high);
        const yLow = yScale(r.low);
        const yOpen = yScale(r.open);
        const yClose = yScale(r.close);
        const isUp = r.close >= r.open;
        const colorClass = isUp ? "#16a34a" : "#dc2626"; // tailwind green-600 / red-600
        const bodyTop = Math.min(yOpen, yClose);
        const bodyBottom = Math.max(yOpen, yClose);
        const bodyH = Math.max(1, bodyBottom - bodyTop);
        return (
          <g key={i}>
            {/* wick */}
            <line
              x1={x}
              x2={x}
              y1={yHigh}
              y2={yLow}
              stroke={colorClass}
              strokeWidth={1}
            />
            {/* body */}
            <rect
              x={x - bodyWidth / 2}
              y={bodyTop}
              width={bodyWidth}
              height={bodyH}
              fill={colorClass}
              opacity={0.85}
              rx={1}
            />
          </g>
        );
      })}
    </svg>
  );
}

// ---------------- Main component (use React.FC to avoid JSX signature issues) ----------------
const UserAnalytics: React.FC = () => {
  const [meta, setMeta] = useState<MetaItem[]>([]);
  const [dataMap, setDataMap] = useState<Record<string, DataEntry>>({});
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSymbol, setModalSymbol] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadMeta() {
      try {
        setLoadingMeta(true);
        const resp = await fetch(`${API_BASE}/data_lake/meta/stocks_meta.csv`);
        if (!resp.ok)
          throw new Error("stocks_meta.csv not found at /data_lake/meta/");
        const text = await resp.text();
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const parsed = lines
          .map((l) => {
            const parts = l.split(",").map((p) => p.trim());
            if (/^symbol$/i.test(parts[0])) return null;
            if (!parts[0]) return null;
            return {
              symbol: parts[0],
              sector: parts[1] || "Unknown",
            } as MetaItem;
          })
          .filter(Boolean) as MetaItem[];
        if (mounted) setMeta(parsed);
      } catch (err: any) {
        setGlobalError(err?.message || "Failed to load stocks_meta.csv");
      } finally {
        if (mounted) setLoadingMeta(false);
      }
    }
    loadMeta();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!meta.length) return;

    meta.forEach((m) => {
      setDataMap((prev) => ({ ...prev, [m.symbol]: { loading: true } }));
      (async function fetchSymbol(symbol: string) {
        // try fetching from /data_lake/structured/
        const tryPaths = [
          `${API_BASE}/data_lake/structured/${symbol}.csv`,
          `${API_BASE}/data_lake/structured/${symbol}=X.csv`,
          `${API_BASE}/data_lake/structured/${symbol.toUpperCase()}.csv`,
        ];
        let text: string | null = null;
        for (const p of tryPaths) {
          try {
            const r = await fetch(p);
            if (!r.ok) continue;
            text = await r.text();
            break;
          } catch (e) {
            continue;
          }
        }
        if (!text) {
          setDataMap((prev) => ({
            ...prev,
            [symbol]: { loading: false, error: "CSV not found" },
          }));
          return;
        }

        try {
          const rows = parseStockCSV(text);
          if (!rows.length) {
            setDataMap((prev) => ({
              ...prev,
              [symbol]: { loading: false, error: "No valid rows" },
            }));
            return;
          }
          rows.sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0));
          const stats = computeStats(rows);
          if (!stats) {
            setDataMap((prev) => ({
              ...prev,
              [symbol]: { loading: false, error: "Could not compute stats" },
            }));
            return;
          }
          setDataMap((prev) => ({
            ...prev,
            [symbol]: { loading: false, error: null, stats },
          }));
        } catch (e: any) {
          setDataMap((prev) => ({
            ...prev,
            [symbol]: { loading: false, error: e?.message || "Parse error" },
          }));
        }
      })(m.symbol);
    });
  }, [meta]);

  function openModal(symbol: string) {
    setModalSymbol(symbol);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setModalSymbol(null);
  }

  return (
    <div className="w-screen h-screen flex flex-col">
      <Header showSignIn />
      <div className="w-full flex-1 bg-gradient-to-br from-gray-100 via-gray-200 to-gray-400 p-8 overflow-auto">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 drop-shadow-lg">
                User Analytics
              </h1>
              <p className="text-sm text-gray-700 mt-1"></p>
            </div>
            <div>
              <button
                onClick={() => {
                  setLoadingMeta(true);
                  setGlobalError(null);
                  fetch(`${API_BASE}/data_lake/meta/stocks_meta.csv`)
                    .then((r) => {
                      if (!r.ok) throw new Error("stocks_meta.csv not found");
                      return r.text();
                    })
                    .then((text) => {
                      const lines = text
                        .split(/\r?\n/)
                        .map((l) => l.trim())
                        .filter(Boolean);
                      const parsed = lines
                        .map((l) => {
                          const parts = l.split(",").map((p) => p.trim());
                          if (/^symbol$/i.test(parts[0])) return null;
                          if (!parts[0]) return null;
                          return {
                            symbol: parts[0],
                            sector: parts[1] || "Unknown",
                          } as MetaItem;
                        })
                        .filter(Boolean) as MetaItem[];
                      setMeta(parsed);
                    })
                    .catch((e) =>
                      setGlobalError(e?.message || "Failed to reload")
                    )
                    .finally(() => setLoadingMeta(false));
                }}
                className="bg-gray-800 hover:bg-gray-900 text-white font-semibold px-4 py-2 rounded-xl shadow-lg transition-all duration-200 hover:cursor-pointer hover:scale-[1.02] active:scale-95"
              >
                Reload
              </button>
            </div>
          </div>

          {globalError && (
            <div className="bg-red-100 text-red-800 p-3 rounded mb-4">
              {globalError}
            </div>
          )}

          {loadingMeta ? (
            <div className="text-gray-700">Loading stock list...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {meta.map((m) => {
                const entry = dataMap[m.symbol] || { loading: true };
                const { loading, error, stats } = entry;
                return (
                  <div
                    key={m.symbol}
                    className="bg-white rounded-2xl p-4 shadow-lg border border-gray-200"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-lg font-semibold text-gray-900">
                          {m.symbol}
                        </div>
                        <div className="text-xs text-gray-500">{m.sector}</div>
                      </div>
                      <div className="text-right">
                        {loading ? (
                          <div className="text-sm text-gray-500">loading…</div>
                        ) : error ? (
                          <div className="text-sm text-red-600">No data</div>
                        ) : (
                          <>
                            <div className="text-xl font-bold text-gray-900">
                              {stats!.latest.close.toFixed(3)}
                            </div>
                            <div
                              className={`text-sm font-medium ${
                                stats!.pctChange >= 0
                                  ? "text-green-600"
                                  : "text-red-600"
                              }`}
                            >
                              {stats!.pctChange >= 0 ? "▲" : "▼"}{" "}
                              {stats!.pctChange.toFixed(2)}%
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-3">
                      {loading ? null : error ? (
                        <div className="text-xs text-gray-500">
                          Reason: {error}
                        </div>
                      ) : (
                        <>
                          <div
                            className="w-full h-12 cursor-pointer"
                            onClick={() => openModal(m.symbol)}
                          >
                            <Sparkline values={stats!.closes} />
                          </div>

                          <div className="mt-1 w-full h-6">
                            <MiniVolume volumes={stats!.volumes || []} />
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="text-xs text-gray-600">
                              Vol avg:{" "}
                              <span className="font-medium text-gray-900">
                                {formatNumberShort(stats!.avgVolume)}
                              </span>
                            </div>
                            <div className="text-xs text-gray-600">
                              Volatility:{" "}
                              <span className="font-medium text-gray-900">
                                {stats!.volatility.toFixed(3)}
                              </span>
                            </div>
                            <div>
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                  stats!.grade === "A"
                                    ? "bg-green-100 text-green-800"
                                    : stats!.grade === "B"
                                    ? "bg-yellow-100 text-yellow-800"
                                    : "bg-red-100 text-red-800"
                                }`}
                              >
                                {stats!.grade}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 text-xs text-gray-600">
                            Momentum (since start):{" "}
                            <span className="font-medium">
                              {stats!.momentum.toFixed(2)}%
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="mt-3 flex justify-end">
                      <button
                        onClick={() => openModal(m.symbol)}
                        className="text-sm text-gray-700 underline hover:cursor-pointer hover:text-gray-900 transition-all duration-200"
                      >
                        Open chart
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {modalOpen && modalSymbol && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={closeModal} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-[90%] max-w-4xl p-6 z-10 overflow-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold">{modalSymbol}</h2>
                <div className="text-sm text-gray-600">
                  Full interactive chart
                </div>
              </div>
              <div>
                <button
                  onClick={closeModal}
                  className="px-3 py-1 rounded bg-gray-100 hover:cursor-pointer transition-all duration-200 hover:bg-red-600 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="mt-4">
              {dataMap[modalSymbol] && dataMap[modalSymbol].stats ? (
                (() => {
                  const stats = dataMap[modalSymbol].stats!;
                  const volumes = stats.rows.map((r) => r.volume || 0);

                  return (
                    <>
                      <div className="w-full h-64">
                        <CandleChart rows={stats.rows} />
                      </div>
                      <div className="mt-2 w-full">
                        <MiniVolume volumes={volumes} />
                      </div>

                      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-gray-50 p-4 rounded">
                          Latest close:{" "}
                          <div className="text-lg font-semibold">
                            {stats.latest.close.toFixed(3)}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-4 rounded">
                          Change (1d):{" "}
                          <div className="text-lg font-semibold">
                            {stats.pctChange.toFixed(2)}%
                          </div>
                        </div>
                        <div className="bg-gray-50 p-4 rounded">
                          Grade:{" "}
                          <div className="text-lg font-semibold">
                            {stats.grade}
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()
              ) : (
                <div className="text-gray-600">No data for {modalSymbol}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserAnalytics;
