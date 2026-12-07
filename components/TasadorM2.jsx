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
//   NEXT_PUBLIC_M2_WIDGET_URL  https://<motor>/widget.js
//   NEXT_PUBLIC_M2_WIDGET_KEY  clave pública (pk_) registrada para este dominio
const WIDGET_URL = process.env.NEXT_PUBLIC_M2_WIDGET_URL;
const WIDGET_KEY = process.env.NEXT_PUBLIC_M2_WIDGET_KEY;
// Opcional: dónde se arma el informe PDF. Sin esta variable, el widget usa m2-patagonia.app.
const INFORME_URL = process.env.NEXT_PUBLIC_M2_INFORME_URL;

let cargaDelScript = null;
function cargarScript() {
  if (typeof window !== "undefined" && window.M2Tasador?.montar) return Promise.resolve();
  if (!cargaDelScript) {
    cargaDelScript = new Promise((resolver, rechazar) => {
      const s = document.createElement("script");
      s.src = WIDGET_URL;
      s.async = true;
      s.dataset.modo = "manual";
      s.onload = () => (window.M2Tasador?.montar ? resolver() : rechazar(new Error("sin montar")));
      s.onerror = () => rechazar(new Error("no cargó"));
      document.head.appendChild(s);
    }).catch((e) => {
      cargaDelScript = null; // permite reintentar en la próxima visita a la página
      throw e;
    });
  }
  return cargaDelScript;
}

function usd(n) {
  return Number.isFinite(Number(n)) ? `USD ${Number(n).toLocaleString("es-AR")}` : "";
}

const WA_TASAR = `${WA_URL}?text=${encodeURIComponent("Hola Milton, quiero saber cuánto vale mi propiedad.")}`;

export default function TasadorM2({ origen = "vender", estilo = "integrado" }) {
  const contenedor = useRef(null);
  const { trackEvent } = useAnalytics();
  const [fallo, setFallo] = useState(false);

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
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });

    return () => {
      vigente = false;
      destino.removeEventListener("m2:estimacion", alEstimar);
      destino.removeEventListener("m2:contacto", alContactar);
      montado?.desmontar?.();
      destino.remove();
    };
  }, [origen, estilo, trackEvent]);

  if (!WIDGET_URL || !WIDGET_KEY) return null;
  if (fallo) {
    return (
      <div className="rounded-2xl border border-gray-200 p-8">
        <p className="text-lg font-semibold text-gray-900">El tasador no está disponible en este momento.</p>
        <p className="mt-2 text-sm text-gray-500">Escribile a Milton y te pasa un valor de referencia de tu propiedad.</p>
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
  return <div ref={contenedor} className="min-h-[360px]" />;
}
