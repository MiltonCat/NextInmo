"use client";
import { useEffect, useRef, useState } from "react";
import { WA_URL } from "@/config";
import { registrarConsulta } from "@/lib/registrarConsulta";
import { useAnalytics } from "@/hooks/useAnalytics";

// Tasador de m² Patagonia integrado en la web (7/12/2026).
//
// El widget se dibuja con la tipografía y los colores de Catalán, así que se ve
// como parte del sitio. Cuando la persona deja sus datos, el widget avisa con
// el evento "m2:contacto" y acá se guarda en el CRM como cualquier otra
// consulta (tipo "tasacion"). El contacto también queda en el panel de m².
//
// El script se carga una sola vez en modo manual y cada montaje le pasa su
// propio elemento: así no choca con el doble montaje de React en desarrollo ni
// con la navegación entre páginas.
//
// Se configura con dos variables públicas. Sin ellas no se muestra nada:
//   NEXT_PUBLIC_M2_WIDGET_URL  https://m2-patagonia.app/widget.js
//     (no usar la dirección del motor: si está dormido, el formulario tarda más de un minuto)
//   NEXT_PUBLIC_M2_WIDGET_KEY  clave pública (pk_) registrada para este dominio
const WIDGET_URL = process.env.NEXT_PUBLIC_M2_WIDGET_URL;
const WIDGET_KEY = process.env.NEXT_PUBLIC_M2_WIDGET_KEY;
// Opcional: dónde se arma el informe PDF. Sin esta variable, el widget usa m2-patagonia.app.
const INFORME_URL = process.env.NEXT_PUBLIC_M2_INFORME_URL;

// Si en este tiempo no llegó el código del tasador, se ofrece reintentar o escribir.
const TOPE_CARGA = 12000;

let cargaDelScript = null;
let cargasFallidas = 0;
function cargarScript() {
  if (typeof window !== "undefined" && window.M2Tasador?.montar) return Promise.resolve();
  if (!cargaDelScript) {
    cargaDelScript = new Promise((resolver, rechazar) => {
      const s = document.createElement("script");
      // Al reintentar se cambia la dirección: si el primer pedido quedó colgado, el navegador
      // haría esperar al segundo detrás de él.
      s.src = cargasFallidas ? `${WIDGET_URL}${WIDGET_URL.includes("?") ? "&" : "?"}r=${cargasFallidas}` : WIDGET_URL;
      s.async = true;
      s.dataset.modo = "manual";
      const reloj = setTimeout(() => {
        s.remove();
        rechazar(new Error("tardó demasiado"));
      }, TOPE_CARGA);
      s.onload = () => {
        clearTimeout(reloj);
        if (window.M2Tasador?.montar) resolver();
        else rechazar(new Error("sin montar"));
      };
      s.onerror = () => {
        clearTimeout(reloj);
        s.remove();
        rechazar(new Error("no cargó"));
      };
      document.head.appendChild(s);
    }).catch((e) => {
      cargasFallidas += 1;
      cargaDelScript = null; // permite reintentar en la próxima visita a la página
      throw e;
    });
  }
  return cargaDelScript;
}

// Deja el tasador listo antes de que lo pidan. No despierta al motor: eso pasa al abrirlo.
export function precargarTasador() {
  if (WIDGET_URL && WIDGET_KEY) cargarScript().catch(() => {});
}

function Esqueleto() {
  return (
    <div role="status" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">Cargando el tasador</span>
      <div className="h-1 rounded-full bg-gray-100" />
      <div className="mt-7 h-6 w-4/5 rounded-md bg-gray-100" />
      <div className="mt-3 h-4 w-3/5 rounded-md bg-gray-100" />
      <div className="mt-6 grid grid-cols-2 gap-2.5">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-gray-100" />)}
      </div>
    </div>
  );
}

function usd(n) {
  return Number.isFinite(Number(n)) ? `USD ${Number(n).toLocaleString("es-AR")}` : "";
}

const WA_TASAR = `${WA_URL}?text=${encodeURIComponent("Hola Milton, quiero saber cuánto vale mi propiedad.")}`;

export default function TasadorM2({ origen = "vender", estilo = "integrado" }) {
  const contenedor = useRef(null);
  const { trackEvent } = useAnalytics();
  const [fallo, setFallo] = useState(false);
  const [listo, setListo] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const host = contenedor.current;
    if (!host || !WIDGET_URL || !WIDGET_KEY) return undefined;
    let vigente = true;
    let montado = null;

    const destino = document.createElement("div");
    host.appendChild(destino);

    const alEstimar = (e) => {
      trackEvent("tasacion_estimada", { origen, ciudad: e.detail?.propiedad?.ciudad });
    };
    const alContactar = (e) => {
      const d = e.detail || {};
      const p = d.propiedad || {};
      const t = d.tasacion || {};
      registrarConsulta({
        tipo: "tasacion",
        nombre: d.nombre,
        email: d.email,
        telefono: d.telefono,
        mensaje: `Tasó online: ${p.tipo_propiedad || "propiedad"} en ${p.barrio || "?"} (${t.ciudad_display || p.ciudad || ""}), ` +
          `${p.superficie_cubierta || "?"} m² cubiertos. Valor estimado ${usd(t.valor_total_usd)} ` +
          `(rango ${usd(t.rango_min_usd)} a ${usd(t.rango_max_usd)}).`,
        detalle: { origen: `tasador_m2_${origen}`, propiedad: p, valor_total_usd: t.valor_total_usd,
          rango_min_usd: t.rango_min_usd, rango_max_usd: t.rango_max_usd },
      });
      trackEvent("tasacion_completada", { origen, ciudad: p.ciudad });
    };
    destino.addEventListener("m2:estimacion", alEstimar);
    destino.addEventListener("m2:contacto", alContactar);

    cargarScript()
      .then(() => {
        if (!vigente) return;
        montado = window.M2Tasador.montar(destino, {
          key: WIDGET_KEY,
          ciudades: "sma,bariloche,villa-la-angostura,neuquen",
          color: "#E8325A",
          boton: "#222222",
          tinta: "#222222",
          radio: "12",
          estilo,
          inmobiliaria: "Catalán Propiedades",
          privacidad: "https://catalanpropiedades.com.ar/privacidad",
          ...(INFORME_URL ? { informe: INFORME_URL } : {}),
        });
        if (montado) setListo(true);
        else setFallo(true);
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });

    return () => {
      vigente = false;
      destino.removeEventListener("m2:estimacion", alEstimar);
      // "m2:contacto" no se quita: si la persona cierra el panel justo después de mandar sus
      // datos, la consulta igual tiene que quedar en el CRM.
      montado?.desmontar?.();
      destino.remove();
    };
  }, [origen, estilo, trackEvent, intento]);

  if (!WIDGET_URL || !WIDGET_KEY) return null;
  if (fallo) {
    return (
      <div className="rounded-2xl border border-gray-200 p-8">
        <p className="text-lg font-semibold text-gray-900">El tasador no está disponible en este momento.</p>
        <p className="mt-2 text-sm text-gray-500">Escribile a Milton y te pasa un valor de referencia de tu propiedad.</p>
        <button
          type="button"
          onClick={() => { setFallo(false); setListo(false); setIntento((n) => n + 1); }}
          className="mr-3 mt-5 inline-flex items-center justify-center rounded-full border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-900 transition-colors hover:border-gray-900"
        >
          Reintentar
        </button>
        <a
          href={WA_TASAR}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center justify-center rounded-full bg-gray-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-700"
        >
          Escribir por WhatsApp
        </a>
      </div>
    );
  }
  return (
    <div className="min-h-[360px]">
      {!listo && <Esqueleto />}
      <div ref={contenedor} />
    </div>
  );
}
