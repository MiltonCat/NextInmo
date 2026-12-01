"use client";
// Carga Google Analytics 4 (gtag.js) y decide, en cada navegación, si ESTE
// dispositivo debe medirse o no. Para silenciar usa el flag nativo de gtag.js
// `window['ga-disable-<ID>']`: cuando es true, gtag.js no envía NINGÚN hit,
// incluidas las páginas vistas automáticas del Enhanced Measurement (que se
// disparan solas en cada cambio de URL del SPA — ver docs de Next sobre GA4).
//
// Se silencia en dos casos:
//   1. Cualquier ruta /admin → el panel privado no es tráfico real del sitio.
//   2. Opt-out manual del dueño ("no contarme"), guardado en localStorage por
//      NoTrackToggle. Sirve para no inflar las visitas cuando él mismo navega
//      la web pública desde su celular o PC.
//
// La carga inicial también la cubre este componente (01/12/2026): antes había
// un guard síncrono en el <head> de app/layout.js, pero con Next 16 / React 19
// todo <script> ejecutable en el layout tira en desarrollo "Encountered a
// script tag while rendering React component". Ahora el flag se fija durante
// el render, antes de cualquier efecto, y gtag.js se inyecta recién después
// (afterInteractive, en un efecto), así que la primera vista ya lo respeta.
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

// El ID de medición es público (aparece en el HTML), así que se deja un
// respaldo hardcodeado: si falta la variable de entorno en Vercel, GA sigue
// funcionando igual en vez de apagarse en silencio (pasó el 12/07/2026).
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-BPWSKDWRBN";

function shouldDisable(pathname) {
  if (typeof window === "undefined") return false;
  if (pathname && pathname.startsWith("/admin")) return true;
  try {
    return localStorage.getItem("cp-no-track") === "1";
  } catch {
    return false;
  }
}

export default function GoogleAnalytics() {
  const pathname = usePathname();

  // Se fija en el render (idempotente) para que valga ya en la primera vista,
  // antes de que los efectos inyecten gtag.js.
  if (GA_ID && typeof window !== "undefined") {
    window[`ga-disable-${GA_ID}`] = shouldDisable(pathname);
  }

  // En cada cambio de ruta, recalcular el flag para la página a la que se entra.
  useEffect(() => {
    if (!GA_ID) return;
    window[`ga-disable-${GA_ID}`] = shouldDisable(pathname);
  }, [pathname]);

  if (!GA_ID) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', '${GA_ID}');
      `}</Script>
    </>
  );
}
