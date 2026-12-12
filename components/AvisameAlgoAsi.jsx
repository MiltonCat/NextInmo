"use client";

// "Avisame cuando entre algo así" (10/12/2026).
//
// Pide solo el correo, en el momento en que la persona ya dijo qué busca:
//  - en el listado, cuando la búsqueda no encuentra lo que pidió ("busqueda");
//  - al final del listado cuando sí hay resultados, por si ninguno es el
//    indicado ("listado", 11/12/2026);
//  - en la ficha de una propiedad, por si esa no es la indicada ("ficha");
//  - en la página de un barrio ("barrio").
//
// Lo que buscaba viaja con el alta (tipo, zona, precio, dormitorios) y queda
// en las notas del suscriptor: Milton lo ve en /admin/suscriptores y sirve
// para mandarle a cada uno lo que le interesa cuando la lista crezca.
//
// Usa el mismo /api/suscripcion y los mismos eventos del Radar que el
// formulario del home, con su propio `placement`, así en GA4 se comparan.

import { useEffect, useRef, useState } from "react";
import { useAnalytics } from "@/hooks/useAnalytics";
import CampoTrampa from "./CampoTrampa";

// Los tipos que acepta /api/suscripcion. El resto viaja como texto.
const TIPO_NORMAL = {
  casa: "casa",
  departamento: "departamento",
  monoambiente: "departamento",
  ph: "departamento",
  cabaña: "cabaña",
  cabañas: "cabaña",
  cabana: "cabaña",
  cabanas: "cabaña",
  lote: "lote",
  lotes: "lote",
  terreno: "lote",
  local: "comercial",
  comercial: "comercial",
};

export function tipoParaSuscripcion(tipo) {
  if (!tipo) return null;
  return TIPO_NORMAL[String(tipo).trim().toLowerCase()] ?? null;
}

// "hasta USD 200.000", "desde USD 80.000", "USD 80.000 a 200.000".
// El alquiler va en pesos, como en el resto del sitio.
export function textoPresupuesto(min, max, operacion) {
  const moneda = operacion === "alquiler" ? "$" : "USD";
  const n = (v) => Number(v).toLocaleString("es-AR");
  const tieneMin = Number(min) > 0;
  const tieneMax = Number(max) > 0;
  if (tieneMin && tieneMax) return `${moneda} ${n(min)} a ${n(max)}`;
  if (tieneMax) return `hasta ${moneda} ${n(max)}`;
  if (tieneMin) return `desde ${moneda} ${n(min)}`;
  return null;
}

export default function AvisameAlgoAsi({
  placement,
  titulo = "¿No encontraste lo que buscás?",
  texto = "Dejanos tu correo y te avisamos apenas entre algo así.",
  operacion = null,
  tipo = null,
  zona = null,
  presupuesto = null,
  dormitorios = null,
  busqueda = null,
  className = "",
}) {
  const [email, setEmail] = useState("");
  const [trampa, setTrampa] = useState("");
  const [estado, setEstado] = useState("idle"); // idle | enviando | ok | error
  const refCaja = useRef(null);
  const visto = useRef(false);
  const empezado = useRef(false);
  const { trackRadarView, trackRadarSignupStart, trackRadarSignupComplete, trackNewsletterSignup } = useAnalytics();

  const tipoNormal = tipoParaSuscripcion(tipo);

  // Si la persona cambia la búsqueda (o pasa a otra ficha) el aviso vuelve a
  // empezar: el "Listo" de antes era para otra cosa y esta todavía no se anotó.
  const criterio = JSON.stringify([placement, operacion, tipo, zona, presupuesto, dormitorios, busqueda]);
  const [criterioMostrado, setCriterioMostrado] = useState(criterio);
  const criterioActual = useRef(criterio);
  if (criterio !== criterioMostrado) {
    setCriterioMostrado(criterio);
    setEstado("idle");
  }
  useEffect(() => {
    criterioActual.current = criterio;
  }, [criterio]);
  // Lo que se le muestra a la persona: qué le vamos a avisar.
  const resumen = [
    tipo ? String(tipo) : null,
    operacion === "alquiler" ? "en alquiler" : null,
    zona ? `en ${zona}` : null,
    dormitorios ? `${dormitorios} dorm.` : null,
    presupuesto || null,
    busqueda && !tipo && !zona ? `«${busqueda}»` : null,
  ].filter(Boolean).join(" · ");

  useEffect(() => {
    const el = refCaja.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting && !visto.current) {
          visto.current = true;
          trackRadarView(placement);
          obs.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [placement, trackRadarView]);

  function alEmpezar() {
    if (empezado.current) return;
    empezado.current = true;
    trackRadarSignupStart(placement);
  }

  async function enviar(e) {
    e.preventDefault();
    if (estado === "enviando") return;
    setEstado("enviando");
    const criterioEnviado = criterio;
    try {
      const res = await fetch("/api/suscripcion/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          source: placement,
          operacion,
          tipo: tipoNormal,
          zona,
          presupuesto,
          dormitorios: dormitorios ? String(dormitorios) : null,
          // El tipo que no entra en la lista de la API igual queda guardado.
          busqueda: busqueda || (tipo && !tipoNormal ? String(tipo) : null),
          trampa,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const ok = res.ok && data.ok;
      if (ok) {
        const interes = operacion === "alquiler" ? "alquilar" : operacion === "venta" ? "comprar" : "no_indicado";
        trackNewsletterSignup(interes);
        trackRadarSignupComplete(placement, interes);
      }
      // Si mientras tanto cambió la búsqueda, no confirmamos la nueva.
      if (criterioActual.current !== criterioEnviado) return;
      setEstado(ok ? "ok" : "error");
    } catch {
      if (criterioActual.current === criterioEnviado) setEstado("error");
    }
  }

  return (
    <div ref={refCaja} className={`rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 ${className}`}>
      {estado === "ok" ? (
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700" aria-hidden="true">✓</span>
          <div>
            <p className="font-bold text-gray-900">Listo, te avisamos</p>
            <p className="mt-1 text-sm text-gray-600">Cuando entre algo así te llega un correo. Podés darte de baja desde cualquiera de ellos.</p>
          </div>
        </div>
      ) : (
        <form onSubmit={enviar} onFocus={alEmpezar}>
          <CampoTrampa valor={trampa} onChange={setTrampa} />
          <p className="font-bold text-gray-900">{titulo}</p>
          <p className="mt-1 text-sm text-gray-600">{texto}</p>
          {resumen && (
            <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-700">
              <span className="font-semibold">Te avisamos de:</span> {resumen}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor={`avisame-${placement}`}>Tu correo</label>
            <input
              id={`avisame-${placement}`}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Tu correo"
              autoComplete="email"
              className="min-h-12 flex-1 rounded-xl border border-gray-200 bg-white px-3.5 text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/10"
            />
            <button
              type="submit"
              disabled={estado === "enviando"}
              className="min-h-12 rounded-xl bg-gray-900 px-6 font-semibold text-white transition-colors hover:bg-gray-700 disabled:opacity-60"
            >
              {estado === "enviando" ? "Anotando…" : "Avisame"}
            </button>
          </div>
          {estado === "error" && (
            <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">No pudimos anotarte. Revisá el correo e intentá de nuevo.</p>
          )}
          <p className="mt-3 text-xs text-gray-500">Solo te escribimos por propiedades. Te das de baja con un clic.</p>
        </form>
      )}
    </div>
  );
}
