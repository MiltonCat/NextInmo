// Registro de búsquedas del catálogo (01/12/2026). Ver scripts/setup-busquedas.mjs
// para qué se guarda y por qué. El navegador lo llama fire-and-forget: esta
// ruta contesta siempre rápido y nunca rompe la página.
import { NextResponse, after } from "next/server";
import { normalizarBusqueda } from "@/lib/busquedas.mjs";
import { rest } from "@/lib/supabaseRest";
import { getClientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  // Una persona que tipea y filtra genera varias búsquedas, pero el navegador
  // ya espera a que deje de escribir. 30 por minuto por IP corta los bots.
  if (!rateLimit(`busqueda:${getClientIp(request)}`, { limit: 30, windowMs: 60_000 })) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const fila = normalizarBusqueda(body);
  if (!fila) return NextResponse.json({ ok: true, guardada: false });

  // after(): se escribe después de responder, sin que Vercel congele la
  // función antes de terminar. Si la tabla no existe todavía, se pierde la
  // fila y queda en el log; la página no se entera.
  after(async () => {
    try {
      await rest("busquedas", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(fila),
      });
    } catch (error) {
      console.error("[/api/busqueda] no se pudo guardar:", error?.message || error);
    }
  });

  return NextResponse.json({ ok: true, guardada: true });
}
