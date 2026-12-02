"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { pareceConsulta } from "@/lib/luciaAdvisor.mjs";
import RespuestaBuscador from "@/components/RespuestaBuscador";
import LuciaDot from "@/components/LuciaDot";

// El buscador «Empezá tu búsqueda» de la portada en celular (en la portada
// móvil no hay barra de arriba). Igual que la barra de escritorio
// (Navbar.jsx, 02/12/2026): una búsqueda va al catálogo y una pregunta la
// responde Lucía acá abajo, sin abrir el chat.
export default function BuscadorPortadaMovil() {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [pregunta, setPregunta] = useState(null);
  const esPregunta = texto.trim().length > 3 && pareceConsulta(texto);

  const enviar = (e) => {
    e.preventDefault();
    const frase = texto.trim();
    if (esPregunta) { setPregunta(frase); return; }
    router.push(frase ? `/propiedades/?search=${encodeURIComponent(frase)}` : "/propiedades/");
  };

  return (
    <div className="md:hidden">
      <form onSubmit={enviar} role="search" aria-label="Buscar propiedades" className="flex min-h-14 items-center justify-center rounded-full border border-gray-200 bg-white px-2 shadow-[0_4px_16px_rgba(0,0,0,0.09)] focus-within:ring-2 focus-within:ring-rose-500">
        <button type="submit" aria-label={esPregunta ? "Preguntarle a Lucía" : "Buscar"} className="flex size-11 shrink-0 items-center justify-center rounded-full">
          <LuciaDot size={36} estado={esPregunta ? "escuchando" : "reposo"} />
        </button>
        <input
          type="search"
          name="search"
          value={texto}
          onChange={(e) => { setTexto(e.target.value); setPregunta(null); }}
          enterKeyHint="search"
          aria-label="Buscá una propiedad o preguntale a Lucía"
          placeholder="Empezá tu búsqueda"
          className="w-44 min-w-0 flex-1 rounded-full bg-transparent py-3 text-base font-medium text-gray-900 outline-none placeholder:text-gray-800"
        />
      </form>
      {!pregunta && esPregunta && (
        <p className="mt-2 px-2 text-center text-xs text-gray-600">Tocá buscar y te responde Lucía.</p>
      )}
      {pregunta && (
        <div className="mt-3 max-h-[60vh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <RespuestaBuscador pregunta={pregunta} />
        </div>
      )}
    </div>
  );
}
