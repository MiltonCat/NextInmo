"use client";
import { useEffect } from "react";
import LuciaDot from "@/components/LuciaDot";
import { useLucia } from "@/components/LuciaProvider";

// Acceso a Lucía dentro de la ficha (01/12/2026). Es el ÚNICO lugar del sitio
// donde aparece: Lucía ayuda cuando hay una decisión concreta, que es cuando
// alguien está mirando una propiedad. En la portada y en los listados no está.
//
// Además de dibujar el botón, avisa qué propiedad se está mirando
// (registrarFicha) y lo retira al salir de la ficha: ChatBot usa eso para
// mostrarse, poner el título arriba del chat y empezar de cero al cambiar de
// propiedad. Es una acción secundaria a propósito: WhatsApp y la visita siguen
// siendo las principales.
export default function PreguntaleALucia({ property }) {
  const { openLucia, registrarFicha, soltarFicha } = useLucia();
  const id = property?.id;
  const titulo = property?.title;

  useEffect(() => {
    if (id == null) return undefined;
    registrarFicha({ id, titulo });
    return () => soltarFicha(id);
  }, [id, titulo, registrarFicha, soltarFicha]);

  if (id == null) return null;

  return (
    <button
      type="button"
      onClick={() => openLucia({ source: "ficha" })}
      className="flex w-full min-h-14 items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-left transition-colors hover:border-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:w-auto"
    >
      <LuciaDot size={32} estado="reposo" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-gray-900">Preguntale a Lucía</span>
        <span className="block text-xs text-gray-500">Dudas sobre esta propiedad: dormitorios, cochera, condiciones…</span>
      </span>
    </button>
  );
}
