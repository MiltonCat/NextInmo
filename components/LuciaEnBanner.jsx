"use client";
import LuciaDot from "@/components/LuciaDot";
import { useLucia } from "@/components/LuciaProvider";

// Lucía dentro de la portada de la home (01/12/2026, pedido de Milton): en
// escritorio vive acá, en el lugar libre del banner, en vez de flotar sobre el
// catálogo. Mismo tamaño y cara que el botón flotante; abre el mismo chat.
// En el celular no se muestra: ahí sigue el botón flotante sobre la barra.
export default function LuciaEnBanner() {
  const { openLucia } = useLucia();
  return (
    <button
      type="button"
      onClick={() => openLucia({ source: "banner_home" })}
      aria-label="Abrir chat con Lucía"
      className="hidden md:flex self-end flex-col items-center gap-1.5 transition-transform duration-200 hover:-translate-y-0.5"
    >
      <span
        className="relative flex items-center justify-center w-20 h-20 rounded-full bg-white/80 border-[1.5px]"
        style={{ borderColor: "rgba(229,68,95,.35)", boxShadow: "0 10px 30px rgba(0,0,0,.25)" }}
      >
        <LuciaDot size={62} estado="reposo" />
      </span>
      <span className="text-[13px] font-semibold leading-tight text-white whitespace-nowrap drop-shadow">
        Preguntale a Lucía
      </span>
    </button>
  );
}
