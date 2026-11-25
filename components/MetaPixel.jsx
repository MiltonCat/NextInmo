"use client";
// Meta Pixel (Facebook/Instagram Ads). Mide las visitas y los contactos por
// WhatsApp que llegan desde los anuncios, para ver el costo por consulta de
// cada campaña en el Administrador de anuncios.
//
// - Se apaga solo si falta NEXT_PUBLIC_META_PIXEL_ID (no hay respaldo
//   hardcodeado: sin ID configurado en Vercel, no se carga nada).
// - Respeta las mismas exclusiones que GoogleAnalytics: rutas /admin y el
//   "no contarme" de este dispositivo (localStorage 'cp-no-track').
// - Evento "Contact": cualquier clic en un enlace a WhatsApp (wa.me). No se
//   envía el texto del mensaje ni datos de la persona.
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

function excluido(pathname) {
  if (typeof window === "undefined") return true;
  if (pathname && pathname.startsWith("/admin")) return true;
  try {
    return localStorage.getItem("cp-no-track") === "1";
  } catch {
    return false;
  }
}

function track(...args) {
  if (typeof window !== "undefined" && typeof window.fbq === "function") {
    window.fbq(...args);
  }
}

export default function MetaPixel() {
  const pathname = usePathname();
  const primeraVista = useRef(true);

  // PageView en las navegaciones del SPA (la primera la manda el init).
  useEffect(() => {
    if (!PIXEL_ID || excluido(pathname)) return;
    if (primeraVista.current) {
      primeraVista.current = false;
      return;
    }
    track("track", "PageView");
  }, [pathname]);

  // Contacto por WhatsApp: un solo listener para todos los enlaces del sitio.
  useEffect(() => {
    if (!PIXEL_ID) return;
    function onClick(event) {
      const link = event.target.closest?.("a[href]");
      if (!link || !/wa\.me|api\.whatsapp\.com/.test(link.href)) return;
      if (excluido(window.location.pathname)) return;
      track("track", "Contact", { content_name: window.location.pathname });
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!PIXEL_ID || excluido(pathname)) return null;

  return (
    <Script id="meta-pixel" strategy="afterInteractive">{`
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
      document,'script','https://connect.facebook.net/en_US/fbevents.js');
      fbq('init', ${JSON.stringify(PIXEL_ID)});
      fbq('track', 'PageView');
    `}</Script>
  );
}
