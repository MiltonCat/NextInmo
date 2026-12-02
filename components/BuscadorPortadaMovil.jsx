"use client";
import { useState } from "react";
import LuciaDot from "@/components/LuciaDot";
import { useLucia } from "@/components/LuciaProvider";

// El buscador «Empezá tu búsqueda» de la portada en celular (en la portada
// móvil no hay barra de arriba). Igual que la barra de escritorio
// (Navbar.jsx, 02/12/2026): lo que se escribe abre el chat de Lucía con esa
// frase. Es la misma Lucía de las fichas, completa. Vacío, va al catálogo.
export default function BuscadorPortadaMovil() {
  const [texto, setTexto] = useState("");
  const { openLucia, luciaAbierta } = useLucia();
  const tieneTexto = texto.trim().length > 0;

  const enviar = (e) => {
    e.preventDefault();
    if (luciaAbierta) { document.querySelector(".lucia-composer-input")?.focus(); return; }
    const frase = texto.trim();
    if (!frase) { window.location.href = "/propiedades/"; return; }
    openLucia({ question: frase, autoSubmit: true, source: "buscador" });
    setTexto("");
    e.currentTarget.querySelector("input")?.blur();
  };

  return (
    <form onSubmit={enviar} role="search" aria-label="Buscar propiedades" className="flex min-h-14 items-center justify-center rounded-full border border-gray-200 bg-white px-2 shadow-[0_4px_16px_rgba(0,0,0,0.09)] focus-within:ring-2 focus-within:ring-rose-500 md:hidden">
      <button type="submit" aria-label="Preguntarle a Lucía" className="flex size-11 shrink-0 items-center justify-center rounded-full">
        <LuciaDot size={36} estado={tieneTexto ? "escuchando" : "reposo"} />
      </button>
      <input
        type="search"
        name="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        readOnly={luciaAbierta}
        onClick={() => { if (luciaAbierta) document.querySelector(".lucia-composer-input")?.focus(); }}
        enterKeyHint="send"
        aria-label="Preguntale a Lucía o buscá una propiedad"
        placeholder={luciaAbierta ? "Seguí la charla con Lucía" : "Empezá tu búsqueda"}
        className="w-44 min-w-0 flex-1 rounded-full bg-transparent py-3 text-base font-medium text-gray-900 outline-none placeholder:text-gray-800"
      />
    </form>
  );
}
