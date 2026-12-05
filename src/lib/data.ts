// Leitura dos JSONs publicados pelo outlap-engine em /data (na raiz do repositório).
import fs from "node:fs";
import path from "node:path";

const DATA = path.resolve(process.cwd(), "data");

export interface SeriesInfo { id: string; name: string; family: string; coverage: "full" | "calendar"; seasons: string[]; short: string }
export interface Session { key: string; type: string; name: string; number: number | null; start_utc: string | null; status: string }
export interface Event {
  key: string; series: string; season: string; round: number | null; name: string; circuit: string | null;
  country: string | null; start_date: string | null; end_date: string | null; status: string;
  counts_for_championship: boolean; sessions: Session[]; extra: Record<string, unknown>;
}
export interface ResultRow { position: number | null; position_text: string; competitors: string[]; team: string | null; points: number; time: string | null }
export interface SessionResult { session_key: string; status: string; rows: ResultRow[] }
export interface StandingRow { position: number; competitor: string; name: string; points: number; wins: number; team: string | null }
export interface Standings { kind: "drivers" | "teams"; source: "official" | "calculated"; after_round: number | null; rows: StandingRow[] }
export interface Competitor { id: string; name: string }

// Sigla curta mostrada na agenda (não usa marcas como logotipo).
const SHORT: Record<string, string> = {
  f1: "F1", motogp: "MGP", moto2: "M2", moto3: "M3",
  "nascar-cup": "CUP", "nascar-oreilly": "ORL", "nascar-truck": "TRK",
};

const read = <T>(...p: string[]): T => JSON.parse(fs.readFileSync(path.join(DATA, ...p), "utf-8"));
const exists = (...p: string[]) => fs.existsSync(path.join(DATA, ...p));

export function allSeries(): SeriesInfo[] {
  const idx = read<Record<string, Omit<SeriesInfo, "id" | "short">>>("index.json");
  return Object.entries(idx)
    .filter(([, v]) => v.seasons.length > 0)
    .map(([id, v]) => ({ id, ...v, short: SHORT[id] ?? id.toUpperCase() }));
}

export const currentSeason = (s: SeriesInfo) => [...s.seasons].sort().at(-1)!;

export function calendar(series: string, season: string): Event[] {
  return exists(series, season, "calendar.json") ? read<Event[]>(series, season, "calendar.json") : [];
}
export function results(series: string, season: string): Record<string, SessionResult> {
  return exists(series, season, "results.json") ? read(series, season, "results.json") : {};
}
export function standings(series: string, season: string): Standings[] {
  return exists(series, season, "standings.json") ? read(series, season, "standings.json") : [];
}
export function competitors(series: string, season: string): Record<string, Competitor> {
  return exists(series, season, "competitors.json") ? read(series, season, "competitors.json") : {};
}

// Agenda compacta de todas as séries, filtrada no navegador (assim a janela de 7 dias
// nunca fica velha, mesmo que o site passe dias sem ser reconstruído).
export function agenda() {
  const rows: Array<Record<string, unknown>> = [];
  for (const s of allSeries()) {
    for (const ev of calendar(s.id, currentSeason(s))) {
      for (const ss of ev.sessions) {
        if (!ss.start_utc) continue;
        rows.push({ s: s.id, e: ev.name, r: ev.round, t: ss.type, n: ss.number, u: ss.start_utc,
          st: ev.status === "cancelled" || ev.status === "postponed" ? ev.status : ss.status });
      }
    }
  }
  return rows.sort((a, b) => String(a.u).localeCompare(String(b.u)));
}
