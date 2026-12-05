// Calendário assinável (.ics) por série. Gerado no build a partir do JSON canônico.
import type { APIRoute } from "astro";
import { allSeries, calendar, currentSeason } from "../../lib/data";
import { sessionLabel } from "../../lib/i18n";

const DUR: Record<string, number> = { practice: 60, practice_ranked: 60, qualifying: 60, sprint_qualifying: 45, sprint: 45, warmup: 15, race: 120 };

export function getStaticPaths() {
  return allSeries().map((s) => ({ params: { series: s.id }, props: { info: s } }));
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/[\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");

export const GET: APIRoute = ({ props }) => {
  const info = props.info as ReturnType<typeof allSeries>[number];
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Outlap//PT", "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${esc(info.name)} (Outlap)`, "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"];
  for (const ev of calendar(info.id, currentSeason(info))) {
    for (const s of ev.sessions) {
      if (!s.start_utc) continue;
      const start = new Date(s.start_utc);
      const end = new Date(start.getTime() + (DUR[s.type] ?? 60) * 60000);
      const cancelled = ev.status === "cancelled";
      lines.push("BEGIN:VEVENT", `UID:${s.key}@outlap`, `DTSTAMP:${stamp(start)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
        `SUMMARY:${esc(`${cancelled ? "[Cancelado] " : ""}${info.name}: ${sessionLabel(s.type, s.number, "pt")}, ${ev.name}`)}`,
        ...(ev.circuit ? [`LOCATION:${esc([ev.circuit, ev.country].filter(Boolean).join(", "))}`] : []),
        `STATUS:${cancelled ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT");
    }
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
};
