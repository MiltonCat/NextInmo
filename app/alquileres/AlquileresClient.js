"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import PropertyCard from "@/components/PropertyCard";
import AvisameAlgoAsi, { textoPresupuesto } from "@/components/AvisameAlgoAsi";
import { useRegistrarBusqueda, disponibles } from "@/hooks/useRegistrarBusqueda";
import { buscarPropiedades, quitarEtiqueta } from "@/lib/buscarPropiedades.mjs";

// Una alquilada que además quedó tildada como reservada cuenta como alquilada.
function rangoDisponibilidad(p) {
  if (p.alquilada) return 2;
  if (p.reservada) return 1;
  return 0;
}

function AlquileresContent({ properties = [] }) {
  const searchParams = useSearchParams();
  const [sortBy, setSortBy] = useState("default");
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");

  // Misma búsqueda que el catálogo (lib/buscarPropiedades.mjs, 01/12/2026):
  // antes acá se comparaba la frase entera contra título, barrio y tipo, sin
  // acentos ni descripción ni características.
  const alquileres = properties.filter((p) => p.modalidad === "alquiler_permanente");
  const busqueda = buscarPropiedades(alquileres, searchQuery);
  const interpretacion = busqueda.interpretacion;
  const filteredProperties = [...busqueda.resultados]
    .sort((a, b) => {
      // Disponibles arriba, después reservadas, alquiladas al final.
      // Vale para cualquier orden elegido: el precio ordena dentro de cada grupo.
      const porEstado = rangoDisponibilidad(a) - rangoDisponibilidad(b);
      if (porEstado !== 0) return porEstado;
      if (sortBy === "price-asc") return (a.precioAlquilerARS || 0) - (b.precioAlquilerARS || 0);
      if (sortBy === "price-desc") return (b.precioAlquilerARS || 0) - (a.precioAlquilerARS || 0);
      return 0;
    });

  // Lo que buscó y cuántos alquileres DISPONIBLES encontró (01/12/2026).
  // Ver hooks/useRegistrarBusqueda.js.
  useRegistrarBusqueda({
    origen: "alquileres",
    operacion: "alquiler",
    texto: searchQuery,
    tipo: interpretacion.filtros.tipos?.[0] || null,
    precioMin: interpretacion.filtros.precioMin ?? null,
    precioMax: interpretacion.filtros.precioMax ?? null,
    dormitoriosMin: interpretacion.filtros.dormitoriosMin ?? null,
    resultados: busqueda.exactos ? disponibles(filteredProperties) : 0,
  });

  // «Avisame cuando entre algo así» (10/12/2026): cuando lo que buscó no está
  // disponible, o directamente no queda ningún alquiler libre. Los alquileres
  // se van rápido: quien llega tarde es justo quien más quiere el aviso.
  const sinLoQueBusca = !busqueda.exactos || disponibles(filteredProperties) === 0;
  const avisoBusqueda = sinLoQueBusca ? (
    <AvisameAlgoAsi
      placement="busqueda"
      titulo="Avisame cuando entre un alquiler así"
      texto="Ahora no tenemos uno disponible que cumpla con esto. Dejanos tu correo y te escribimos apenas entre."
      operacion="alquiler"
      tipo={interpretacion.filtros.tipos?.[0] || null}
      presupuesto={textoPresupuesto(interpretacion.filtros.precioMin, interpretacion.filtros.precioMax, "alquiler")}
      dormitorios={interpretacion.filtros.dormitoriosMin || null}
      busqueda={searchQuery.trim() || null}
      className="mb-6"
    />
  ) : null;

  // El mismo aviso al final del listado cuando SÍ hay alquileres disponibles
  // (11/12/2026), con lo que buscó ya cargado. Ver app/propiedades/PropertiesClient.js.
  const buscoAlgo = searchQuery.trim() !== "";
  const avisoFinal = !avisoBusqueda && filteredProperties.length > 0 ? (
    <AvisameAlgoAsi
      placement="listado"
      titulo="¿No está lo que buscás?"
      texto={buscoAlgo
        ? "Dejanos tu correo y te avisamos cuando entre un alquiler así."
        : "Dejanos tu correo y te avisamos cuando entren alquileres nuevos."}
      operacion="alquiler"
      tipo={interpretacion.filtros.tipos?.[0] || null}
      presupuesto={textoPresupuesto(interpretacion.filtros.precioMin, interpretacion.filtros.precioMax, "alquiler")}
      dormitorios={interpretacion.filtros.dormitoriosMin || null}
      busqueda={searchQuery.trim() || null}
      className="mt-10"
    />
  ) : null;

  return (
    <div className="min-h-screen bg-white">
      <section className="bg-white relative overflow-hidden pt-8 pb-10 md:pt-24 md:pb-12">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-500/30 bg-primary-500/10 mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />
            <span className="text-primary-500 text-xs font-semibold tracking-widest uppercase">Alquileres</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-gray-900 font-jakarta leading-tight">Alquileres permanentes</h1>
          <p className="text-gray-500 text-sm mt-2">San Martín de los Andes · Patagonia Argentina</p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-800 leading-tight">
            Propiedades en alquiler
            <span className="block text-sm font-normal text-gray-500 sm:ml-2 sm:inline sm:text-lg">({filteredProperties.length})</span>
          </h2>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-500 bg-white"
          >
            <option value="default">Ordenar</option>
            <option value="price-asc">Menor precio</option>
            <option value="price-desc">Mayor precio</option>
          </select>
        </div>

        <div className="mb-6">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, ubicación o tipo..."
            className="w-full md:w-96 border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
          />
        </div>

        {interpretacion.etiquetas.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Lo que entendimos de tu búsqueda">
            <span className="text-xs text-gray-500">Buscando:</span>
            {interpretacion.etiquetas.map((etiqueta) => (
              <button
                key={etiqueta.clave}
                type="button"
                onClick={() => setSearchQuery(quitarEtiqueta(searchQuery, etiqueta.clave))}
                aria-label={`Quitar ${etiqueta.texto} de la búsqueda`}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 text-xs font-medium text-gray-800 hover:border-gray-400"
              >
                {etiqueta.texto}
                <span aria-hidden="true" className="text-gray-400">×</span>
              </button>
            ))}
          </div>
        )}
        {!busqueda.exactos && filteredProperties.length > 0 && (
          <p className="mb-4 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
            No hay exactamente eso ahora. <strong>Esto es lo más parecido:</strong>
          </p>
        )}
        {avisoBusqueda}

        {filteredProperties.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProperties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <p className="text-gray-500 text-lg">No se encontraron propiedades en alquiler.</p>
          </div>
        )}
        {avisoFinal}
      </div>
    </div>
  );
}

export default function AlquileresClient({ properties = [] }) {
  return (
    <AlquileresContent properties={properties} />
  );
}
