import { agenda } from "../lib/data";

export function GET() {
  return new Response(JSON.stringify(agenda()), { headers: { "Content-Type": "application/json" } });
}
