"use client";
import { useEffect, useRef } from "react";
import TasadorM2 from "@/components/TasadorM2";

// Panel del tasador de m² Patagonia que se abre desde el menú (7/12/2026).
//
// Escritorio: panel lateral a la derecha. Celular: hoja que sube desde abajo.
// La persona tasa sin salir de la página en la que está. Se cierra con la X,
// con Escape o tocando afuera. También se abre con /#tasar en la dirección.
export const TASADOR_DISPONIBLE = Boolean(
  process.env.NEXT_PUBLIC_M2_WIDGET_URL && process.env.NEXT_PUBLIC_M2_WIDGET_KEY
);

export function TasarIcon({ className = "h-4 w-4" }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 4l9 6.5" />
      <path d="M5 9.5V20h14V9.5" />
      <path d="M9.5 16.5h5" />
      <path d="M12 12.5v4" />
    </svg>
  );
}

export default function PanelTasador({ abierto, onCerrar }) {
  const cerrar = useRef(null);
  // La función de cierre llega nueva en cada render del menú (que se redibuja
  // al scrollear): se guarda en un ref para no reiniciar el efecto ni mover el foco.
  const alCerrar = useRef(onCerrar);
  useEffect(() => {
    alCerrar.current = onCerrar;
  }, [onCerrar]);

  useEffect(() => {
    if (!abierto) return undefined;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const alTeclear = (e) => { if (e.key === "Escape") alCerrar.current(); };
    window.addEventListener("keydown", alTeclear);
    const foco = setTimeout(() => cerrar.current?.focus(), 50);
    return () => {
      clearTimeout(foco);
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  if (!TASADOR_DISPONIBLE || !abierto) return null;

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="panel-tasador-titulo">
      <button
        type="button"
        aria-label="Cerrar el tasador"
        onClick={onCerrar}
        className="absolute inset-0 h-full w-full cursor-default bg-gray-900/30 backdrop-blur-[2px] animate-[tasadorFondo_.25s_ease-out]"
      />
      <div
        className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl bg-white shadow-2xl animate-[tasadorSube_.35s_cubic-bezier(.22,1,.36,1)]
                   md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[480px] md:rounded-none md:rounded-l-3xl md:animate-[tasadorEntra_.35s_cubic-bezier(.22,1,.36,1)]"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-gray-200 md:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 pb-4 pt-4 md:pt-7">
          <div>
            <h2 id="panel-tasador-titulo" className="text-xl font-semibold text-gray-900">
              ¿Cuánto vale tu propiedad?
            </h2>
            <p className="mt-1 text-sm text-gray-500">Gratis y en un minuto, con datos del mercado local.</p>
          </div>
          <button
            ref={cerrar}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">
          <TasadorM2 origen="navbar" estilo="integrado" />
        </div>
      </div>
      <style>{`
        @keyframes tasadorFondo { from { opacity: 0 } to { opacity: 1 } }
        @keyframes tasadorSube { from { transform: translateY(100%) } to { transform: none } }
        @keyframes tasadorEntra { from { transform: translateX(100%) } to { transform: none } }
        @media (prefers-reduced-motion: reduce) { [role="dialog"] * { animation: none !important } }
      `}</style>
    </div>
  );
}
