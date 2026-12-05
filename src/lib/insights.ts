// Leituras derivadas dos dados: situação da temporada, matemática do título e destaque da semana.
import fs from "node:fs";
import path from "node:path";
import { allSeries, calendar, currentSeason, results, standings, type Event, type SeriesInfo, type StandingRow } from "./data";

// Pontos máximos que um piloto pode somar num evento, por tipo de sessão.
// Sem esta tabela a série não recebe matemática do título (NASCAR: playoffs reorganizam os pontos).
const MAX_POINTS: Record<string, Record<string, number>> = {
  f1: { race: 25, sprint: 8 },
  motogp: { race: 25, sprint: 12 },
};

// Ordem de prioridade para o destaque automático (a primeira série com evento na semana vence).
const PRIORITY = ["f1", "motogp", "nascar-cup", "moto2", "moto3", "nascar-oreilly", "nascar-truck"];

export type SeasonState = "running" | "finished" | "upcoming" | "empty";

export interface SeriesSummary {
  info: SeriesInfo;
  season: string;
  state: SeasonState;
  totalRounds: number;
  doneRounds: number;
  next?: { event: Event; firstUtc: string; mainUtc: string | null };
  leader?: StandingRow;
  runnerUp?: StandingRow;
  champion?: StandingRow;          // definido (temporada encerrada ou título matematicamente garantido)
  clinched?: boolean;              // garantido antes do fim
  stillPossible?: StandingRow[];   // quem ainda pode ser campeão
  pointsLeft?: number;
  standingsSource?: "official" | "calculated";
}

const firstUtc = (e: Event) => e.sessions.map((s) => s.start_utc).filter(Boolean).sort()[0] as string | undefined;
const mainUtc = (e: Event) => e.sessions.find((s) => s.type === "race")?.start_utc ?? null;

export function summarize(info: SeriesInfo, now = new Date()): SeriesSummary {
  const season = currentSeason(info);
  const events = calendar(info.id, season);
  const champ = events.filter((e) => e.counts_for_championship && e.status !== "cancelled");
  const res = results(info.id, season);
  const done = champ.filter((e) => e.status === "finished" || e.sessions.some((s) => s.type === "race" && res[s.key]));
  const remaining = champ.filter((e) => !done.includes(e));
  const upcoming = events
    .filter((e) => e.status !== "finished" && e.status !== "cancelled")
    .map((e) => ({ event: e, firstUtc: firstUtc(e), mainUtc: mainUtc(e) }))
    .filter((x): x is { event: Event; firstUtc: string; mainUtc: string | null } => !!x.firstUtc)
    .filter((x) => new Date(x.mainUtc ?? x.firstUtc).getTime() > now.getTime() - 6 * 3600e3)
    .sort((a, b) => a.firstUtc.localeCompare(b.firstUtc));

  const state: SeasonState = !events.length ? "empty" : !done.length ? "upcoming" : remaining.length ? "running" : "finished";
  const s: SeriesSummary = { info, season, state, totalRounds: champ.length, doneRounds: done.length, next: upcoming[0] };

  const drivers = standings(info.id, season).find((x) => x.kind === "drivers");
  if (drivers?.rows.length && info.coverage === "full") {
    s.standingsSource = drivers.source;
    s.leader = drivers.rows[0];
    s.runnerUp = drivers.rows[1];
    const max = MAX_POINTS[info.id];
    if (max) {
      // Pontos ainda em jogo: soma dos máximos das sessões pontuáveis que faltam.
      s.pointsLeft = remaining.reduce((acc, e) => acc + e.sessions.reduce((a, x) => a + (max[x.type] ?? 0), 0), 0);
      s.stillPossible = drivers.rows.filter((r) => s.leader!.points - r.points <= s.pointsLeft!);
      if (state === "finished" || s.stillPossible.length === 1) {
        s.champion = s.leader;
        s.clinched = state !== "finished";
      }
    } else if (state === "finished" && info.family !== "nascar") {
      s.champion = s.leader;
    }
  }
  return s;
}

export function summaries(now = new Date()) {
  return allSeries().map((i) => summarize(i, now))
    .sort((a, b) => PRIORITY.indexOf(a.info.id) - PRIORITY.indexOf(b.info.id));
}

// ---------- Destaque da semana ----------

export interface Highlight {
  kind: "event" | "offseason" | "manual";
  series?: string;
  seriesName?: string;
  eventName?: string;
  startUtc?: string;
  title: { pt: string; en: string };
  detail: { pt: string; en: string };
  href?: string;
}

interface ManualHighlight { from: string; to: string; series?: string; title_pt: string; title_en: string; detail_pt?: string; detail_en?: string }

function manual(now: Date): ManualHighlight | undefined {
  const file = path.resolve(process.cwd(), "content", "destaque.json");
  if (!fs.existsSync(file)) return;
  const list: ManualHighlight[] = JSON.parse(fs.readFileSync(file, "utf-8"));
  return list.find((m) => new Date(m.from) <= now && now <= new Date(m.to));
}

export function highlight(now = new Date()): Highlight {
  const m = manual(now);
  if (m) {
    return { kind: "manual", series: m.series, title: { pt: m.title_pt, en: m.title_en },
      detail: { pt: m.detail_pt ?? "", en: m.detail_en ?? "" } };
  }
  const all = summaries(now);
  const week = now.getTime() + 7 * 864e5;
  const candidates = all
    .filter((s) => s.next && new Date(s.next.firstUtc).getTime() < week)
    .sort((a, b) => PRIORITY.indexOf(a.info.id) - PRIORITY.indexOf(b.info.id));
  const top = candidates[0];
  if (top?.next) {
    const e = top.next.event;
    const isFinal = top.doneRounds === top.totalRounds - 1 && e.counts_for_championship;
    const roundTxt = e.round ? { pt: `Etapa ${e.round} de ${top.totalRounds}`, en: `Round ${e.round} of ${top.totalRounds}` } : { pt: "Fora do campeonato", en: "Non-championship" };
    let title = { pt: e.name, en: e.name };
    let detail = roundTxt;
    if (isFinal && top.champion) {
      detail = { pt: `Última etapa. ${top.champion.name} já garantiu o título.`, en: `Final round. ${top.champion.name} has already clinched the title.` };
    } else if (isFinal && top.stillPossible && top.stillPossible.length > 1) {
      const names = top.stillPossible.map((r) => r.name.split(" ").at(-1)).join(", ");
      detail = { pt: `Última etapa: o título fica entre ${names}.`, en: `Final round: the title is between ${names}.` };
    } else if (isFinal) {
      detail = { pt: "Última etapa da temporada.", en: "Final round of the season." };
    }
    return { kind: "event", series: top.info.id, seriesName: top.info.name, eventName: e.name,
      startUtc: top.next.mainUtc ?? top.next.firstUtc, title, detail, href: `${top.info.id}/` };
  }
  // Férias: mostrar os campeões e quem volta primeiro.
  const back = all.filter((s) => s.next).sort((a, b) => a.next!.firstUtc.localeCompare(b.next!.firstUtc))[0];
  return {
    kind: "offseason",
    title: { pt: "Temporadas encerradas", en: "Seasons are over" },
    detail: back
      ? { pt: `A próxima a voltar é a ${back.info.name}.`, en: `${back.info.name} is the first one back.` }
      : { pt: "Os calendários da próxima temporada entram aqui assim que forem publicados.", en: "Next season's calendars will appear here as soon as they are published." },
    startUtc: back?.next?.firstUtc,
  };
}

// ---------- Agenda (para conflitos e lista compacta) ----------
export const IMPORTANT = new Set(["race", "sprint", "qualifying", "sprint_qualifying"]);
