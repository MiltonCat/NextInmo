import { NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Dictado por voz cuando el navegador no trae reconocimiento propio o lo trae
// a medias: iPhone (Safari pide Siri activado y Chrome de iPhone no lo tiene).
// El celular graba unos segundos, los manda acá y OpenAI devuelve el texto.
// No se guarda el audio: entra, se transcribe y se descarta.
const ENDPOINT = "https://api.openai.com/v1/audio/transcriptions";
const MODELO = "gpt-4o-mini-transcribe";

// Una frase de búsqueda dura pocos segundos. El tope evita que alguien use la
// ruta como transcriptor propio, y queda lejos de los 4,5 MB de Vercel.
const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 20_000;

export async function POST(request) {
  const ip = getClientIp(request);
  if (!rateLimit(`lucia-dictado:minuto:${ip}`, { limit: 10, windowMs: 60_000 })) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  if (!rateLimit(`lucia-dictado:dia:${ip}`, { limit: 100, windowMs: 86_400_000 })) {
    return NextResponse.json({ ok: false, error: "daily_limit" }, { status: 429 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });

  let audio;
  try {
    const form = await request.formData();
    audio = form.get("audio");
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_form" }, { status: 400 });
  }
  if (!audio || typeof audio === "string" || !audio.size) {
    return NextResponse.json({ ok: false, error: "no_audio" }, { status: 400 });
  }
  if (audio.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  }

  const tipo = audio.type || "audio/mp4";
  const extension = tipo.includes("webm") ? "webm" : tipo.includes("ogg") ? "ogg" : tipo.includes("wav") ? "wav" : "mp4";
  const envio = new FormData();
  envio.append("file", audio, `dictado.${extension}`);
  envio.append("model", MODELO);
  envio.append("language", "es");
  // Ayuda a que entienda nombres de la zona en vez de inventar parecidos.
  envio.append("prompt", "Búsqueda inmobiliaria en San Martín de los Andes: departamento, casa, lote, alquiler, Vega San Martín, Chapelco, Lolog, Lácar.");

  const controlador = new AbortController();
  const reloj = setTimeout(() => controlador.abort(), TIMEOUT_MS);
  try {
    const respuesta = await fetch(ENDPOINT, {
      method: "POST",
      signal: controlador.signal,
      headers: { Authorization: `Bearer ${apiKey}` },
      body: envio,
    });
    if (!respuesta.ok) {
      console.error("lucia-dictado: OpenAI respondió", respuesta.status, (await respuesta.text()).slice(0, 300));
      return NextResponse.json({ ok: false, error: "upstream" }, { status: 502 });
    }
    const datos = await respuesta.json();
    const texto = String(datos?.text || "").trim().slice(0, 300);
    return NextResponse.json({ ok: true, texto });
  } catch (error) {
    const corte = error?.name === "AbortError";
    return NextResponse.json({ ok: false, error: corte ? "timeout" : "upstream" }, { status: corte ? 504 : 502 });
  } finally {
    clearTimeout(reloj);
  }
}
