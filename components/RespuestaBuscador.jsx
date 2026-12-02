"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LuciaDot from "@/components/LuciaDot";
import LuciaRespuesta from "@/components/LuciaRespuesta";
import { readLines } from "@/lib/luciaStream.mjs";
import { idConversacionLucia } from "@/lib/conversacionLucia";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { getPropertySlug } from "@/data/properties";
import { useAnalytics } from "@/hooks/useAnalytics";

// Respuesta de Lucía dentro del buscador (02/12/2026, decisión de Milton).
// Cuando lo escrito en la barra es una PREGUNTA (pareceConsulta) y no una
// búsqueda, en vez de ir al catálogo se responde ahí mismo, debajo de la
// barra, con la misma IA del chat (/api/lucia): sabe del sitio, del mercado y
// busca en el catálogo. No abre el chat ni aparece si nadie pregunta.
//
// Cada pregunta queda en lucia_preguntas igual que las del chat (page_path
// dice desde dónde se hizo). El modo prueba (?lucia=prueba) también vale acá.
function esModoPrueba() {
  try { return localStorage.getItem("lucia-modo-prueba") === "1"; } catch { return false; }
}

export default function RespuestaBuscador({ pregunta }) {
  const pathname = usePathname();
  const { trackEvent } = useAnalytics();
  const [estado, setEstado] = useState({ pregunta: null, texto: "", actividad: "", listo: false, error: false, fuentes: [], propiedades: [] });

  useEffect(() => {
    if (!pregunta) return undefined;
    const controller = new AbortController();
    let vivo = true;
    const actualizar = (cambio) => vivo && setEstado((prev) => ({ ...prev, ...cambio(prev) }));
    setEstado({ pregunta, texto: "", actividad: "Lucía está buscando", listo: false, error: false, fuentes: [], propiedades: [] });
    trackEvent("buscador_pregunta_lucia", { largo: pregunta.length, page_path: pathname });

    (async () => {
      let final = null;
      try {
        const response = await fetch("/api/lucia/", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: pregunta,
            history: [],
            pagePath: `${pathname}#buscador`,
            primeraRespuesta: true,
            interno: esModoPrueba(),
            conversacionId: idConversacionLucia(),
            stream: true,
          }),
        });
        if (response.ok && response.headers.get("content-type")?.includes("application/x-ndjson")) {
          await readLines(response.body, (line) => {
            if (!line.trim()) return;
            const event = JSON.parse(line);
            if (event.type === "status") actualizar(() => ({ actividad: event.text }));
            if (event.type === "delta") actualizar((prev) => ({ texto: prev.texto + event.text, actividad: "" }));
            if (event.type === "done") final = event;
            if (event.type === "error") final = { ok: false };
          });
        } else {
          final = await response.json().catch(() => null);
        }
      } catch (e) {
        if (controller.signal.aborted) return;
        final = { ok: false };
      }
      if (!vivo) return;
      if (!final?.ok || !final.answer) {
        trackEvent("buscador_respuesta_lucia", { ok: false });
        actualizar(() => ({ listo: true, error: true, actividad: "" }));
        return;
      }
      const fuentes = (final.sources || []).filter((f) => f?.href && f?.title).slice(0, 3);
      actualizar(() => ({ texto: final.answer, listo: true, actividad: "", fuentes }));
      trackEvent("buscador_respuesta_lucia", { ok: true, fuentes: fuentes.length });

      // Las propiedades que Lucía encontró: se leen de la base por id, así que
      // nada que no esté publicado llega a pantalla (igual que en el chat).
      const ids = (final.propiedades || []).slice(0, 3);
      const supabase = ids.length ? supabaseBrowser() : null;
      if (!supabase) return;
      const { data } = await supabase.from("properties").select("*").in("id", ids);
      if (!vivo || !data?.length) return;
      const ordenadas = ids.map((id) => data.find((p) => String(p.id) === String(id))).filter(Boolean);
      actualizar(() => ({ propiedades: ordenadas }));
    })();

    return () => { vivo = false; controller.abort(); };
  }, [pregunta, pathname, trackEvent]);

  if (!pregunta || estado.pregunta !== pregunta) return null;
  const escribiendo = !estado.listo;

  return (
    <div className="text-left" aria-live="polite">
      <div className="mb-2 flex items-center gap-2">
        <LuciaDot size={28} estado={escribiendo && !estado.texto ? "pensando" : "reposo"} hablando={escribiendo && Boolean(estado.texto)} />
        <span className="text-sm font-semibold text-gray-900">Lucía</span>
        {estado.actividad && <span className="text-xs text-gray-500">{estado.actividad}…</span>}
      </div>

      {estado.error ? (
        <p className="text-sm text-gray-700">
          No pude responderte ahora. Probá de nuevo en un rato o{" "}
          <Link href="/contacto" className="font-semibold text-rose-600 underline">escribinos</Link>.
        </p>
      ) : (
        estado.texto && <div className="text-sm leading-relaxed text-gray-800"><LuciaRespuesta texto={estado.texto} /></div>
      )}

      {estado.propiedades.length > 0 && (
        <div className="mt-3 grid gap-2">
          {estado.propiedades.map((p) => (
            <Link key={p.id} href={`/propiedades/${getPropertySlug(p)}`} className="flex items-center gap-3 rounded-xl border border-gray-200 p-2 transition-colors hover:border-gray-400">
              {p.image && <img src={p.image} alt="" loading="lazy" className="h-12 w-16 shrink-0 rounded-lg object-cover" />}
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-gray-900">{p.title}</span>
                {p.location && <span className="block truncate text-xs text-gray-500">{p.location}</span>}
              </span>
            </Link>
          ))}
        </div>
      )}

      {estado.fuentes.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
          <span className="text-xs text-gray-400">Para leer más:</span>
          {estado.fuentes.map((f) => (
            <Link key={f.href} href={f.href} className="text-xs font-medium text-rose-600 underline">{f.title}</Link>
          ))}
        </div>
      )}
    </div>
  );
}
