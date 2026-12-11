"use client";
import { useState } from "react";
import { useSearchParams, usePathname, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import PropertyCard from "@/components/PropertyCard";
import AvisameAlgoAsi, { textoPresupuesto } from "@/components/AvisameAlgoAsi";
import { useRegistrarBusqueda, disponibles } from "@/hooks/useRegistrarBusqueda";
import { buscarPropiedades, quitarEtiqueta } from "@/lib/buscarPropiedades.mjs";

const PropertyMap = dynamic(() => import("@/components/PropertyMap"), { ssr: false });


const normalize = (v) =>
  v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();


function PropertiesContent({ properties = [], tipoFiltro, tipoLabel, tipoTitulo }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const paramsKey = searchParams.toString();
  const paramFilter = searchParams.get("type") || "Todos";
  const paramSearchQuery = searchParams.get("search") || "";

  const [filterState, setFilterState] = useState({ paramsKey, value: paramFilter });
  const [priceRange, setPriceRange] = useState("Todos");
  const [viewMode, setViewMode] = useState("list");
  const [sortBy, setSortBy] = useState("default");
  const [searchState, setSearchState] = useState({ paramsKey, value: paramSearchQuery });
  const [modalidadTab, setModalidadTab] = useState(
    pathname === "/alquileres" ? "alquiler_permanente" : "venta"
  );

  const filter = filterState.paramsKey === paramsKey ? filterState.value : paramFilter;
  const searchQuery = searchState.paramsKey === paramsKey ? searchState.value : paramSearchQuery;
  const setFilter = (value) => setFilterState({ paramsKey, value });
  const setSearchQuery = (value) => setSearchState({ paramsKey, value });

  // La búsqueda escrita se interpreta con lib/buscarPropiedades.mjs (01/12/2026).
  // Si la frase dice «alquiler» o «venta», manda sobre la pestaña: quien
  // escribe «alquiler centro» en la portada no tiene que encontrar la pestaña.
  const operacionEscrita = buscarPropiedades([], searchQuery).interpretacion.filtros.operacion;
  const tabEfectivo = operacionEscrita === "alquiler" ? "alquiler_permanente"
    : operacionEscrita === "venta" ? "venta"
    : modalidadTab;

  const porFiltros = properties.filter((property) => {
    if (tipoFiltro && !tipoFiltro.includes(property.type)) return false;
    if (tabEfectivo === "alquiler_permanente" && property.modalidad !== "alquiler_permanente") return false;
    if (tabEfectivo === "venta" && property.modalidad === "alquiler_permanente") return false;

    const operation = searchParams.get("operation");

    // El texto escrito ya no se compara letra por letra acá: lo resuelve
    // buscarPropiedades() más abajo, con interpretación y sinónimos.
    const normFilter = normalize(filter);
    const normType   = normalize(property.type);
    const typeMatch = filter === "Todos" ||
      normType === normFilter ||
      (normFilter === "departamento" && normType === "monoambiente") ||
      (normFilter === "cabaña" && (normType === "cabanas" || normType === "ph"));

    const priceMinParam = searchParams.get("priceMin");
    const priceMaxParam = searchParams.get("priceMax");
    const bedroomsParam = searchParams.get("bedrooms");
    const metersParam = searchParams.get("meters");

    const priceMatch =
      priceRange === "Todos" ||
      (priceRange === "Menos de 300000" && property.price < 300000) ||
      (priceRange === "300000-500000" && property.price >= 300000 && property.price <= 500000) ||
      (priceRange === "Más de 500000" && property.price > 500000);

    const minPriceMatch = !priceMinParam || property.price >= parseInt(priceMinParam);
    const maxPriceMatch = !priceMaxParam || property.price <= parseInt(priceMaxParam);
    const bedroomsMatch = !bedroomsParam || property.bedrooms >= parseInt(bedroomsParam);
    const metersMatch = !metersParam || property.area >= parseInt(metersParam);

    const poolParam = searchParams.get("pool");
    const garageParam = searchParams.get("garage");
    const metersMinParam = searchParams.get("metersMin");

    const poolMatch = !poolParam || (poolParam === "si" ? property.features?.includes("Piscina") : !property.features?.includes("Piscina"));
    const garageMatch = !garageParam || (garageParam === "si" ? property.features?.includes("Garaje") : !property.features?.includes("Garaje"));
    const metersMinMatch = !metersMinParam || property.area >= parseInt(metersMinParam);

    const operationMatch = !operation || property.operation === "ambas" || property.operation === operation;

    return typeMatch && priceMatch && minPriceMatch && maxPriceMatch && bedroomsMatch && metersMatch && operationMatch && poolMatch && garageMatch && metersMinMatch;
  });

  const busqueda = buscarPropiedades(porFiltros, searchQuery);
  const interpretacion = busqueda.interpretacion;
  // Sin orden elegido queda el de la búsqueda (lo que más coincide primero).
  const filteredProperties = [...busqueda.resultados].sort((a, b) => {
    if (sortBy === "price-asc") return a.price - b.price;
    if (sortBy === "price-desc") return b.price - a.price;
    return 0;
  });

  // Lo que la persona buscó y cuántas DISPONIBLES encontró (01/12/2026). Es
  // el dato de demanda del sitio: ver hooks/useRegistrarBusqueda.js.
  const rangoPrecio = {
    "Menos de 300000": { max: 300000 },
    "300000-500000": { min: 300000, max: 500000 },
    "Más de 500000": { min: 500000 },
  }[priceRange] || {};
  const numeroParam = (nombre) => {
    const valor = parseInt(searchParams.get(nombre), 10);
    return Number.isFinite(valor) ? valor : null;
  };
  const siNoParam = (nombre) => {
    const valor = searchParams.get(nombre);
    return valor === "si" ? true : valor === "no" ? false : null;
  };
  const buscado = {
    operacion: tabEfectivo === "alquiler_permanente" ? "alquiler" : "venta",
    tipo: tipoLabel || (filter !== "Todos" ? filter : null) || interpretacion.filtros.tipos?.[0] || null,
    precioMin: numeroParam("priceMin") ?? rangoPrecio.min ?? interpretacion.filtros.precioMin ?? null,
    precioMax: numeroParam("priceMax") ?? rangoPrecio.max ?? interpretacion.filtros.precioMax ?? null,
    dormitoriosMin: numeroParam("bedrooms") ?? interpretacion.filtros.dormitoriosMin ?? null,
  };
  useRegistrarBusqueda({
    origen: "catalogo",
    operacion: buscado.operacion,
    tipo: buscado.tipo,
    texto: searchQuery,
    precioMin: buscado.precioMin,
    precioMax: buscado.precioMax,
    dormitoriosMin: buscado.dormitoriosMin,
    metrosMin: numeroParam("metersMin") ?? numeroParam("meters"),
    piscina: siNoParam("pool"),
    cochera: siNoParam("garage"),
    // «Lo más parecido» no responde a lo que pidió: cuenta como 0, que es
    // justo la demanda sin oferta que interesa medir.
    resultados: busqueda.exactos ? disponibles(filteredProperties) : 0,
  });

  const clearFilters = () => {
    setFilter("Todos");
    setPriceRange("Todos");
    setSearchQuery("");
    router.push(pathname);
  };

  const updateSearch = (value) => setSearchQuery(value);

  const hasActiveFilters = searchQuery.trim() !== "" || filter !== "Todos";

  // «Avisame cuando entre algo así» (10/12/2026): aparece cuando la persona
  // buscó algo concreto y no hay nada disponible que lo cumpla. Es el momento
  // en que más sentido tiene dejar el correo.
  const buscoAlgo = hasActiveFilters || Boolean(tipoFiltro) || priceRange !== "Todos" ||
    ["priceMin", "priceMax", "bedrooms", "meters", "metersMin", "pool", "garage"].some((k) => searchParams.get(k));
  const sinLoQueBusca = !busqueda.exactos || disponibles(filteredProperties) === 0;
  const avisoBusqueda = buscoAlgo && sinLoQueBusca ? (
    <AvisameAlgoAsi
      placement="busqueda"
      titulo="Avisame cuando entre algo así"
      texto="Ahora no tenemos exactamente esto. Dejanos tu correo y te escribimos apenas entre."
      operacion={buscado.operacion}
      tipo={buscado.tipo}
      presupuesto={textoPresupuesto(buscado.precioMin, buscado.precioMax, buscado.operacion)}
      dormitorios={buscado.dormitoriosMin || null}
      busqueda={searchQuery.trim() || null}
      className="mb-6"
    />
  ) : null;

  // El mismo aviso al final del listado cuando SÍ hay resultados (11/12/2026).
  // La mayoría de las visitas ven propiedades y se van sin dejar el correo:
  // acá lo puede dejar con la búsqueda que hizo ya cargada. Origen propio
  // ("listado") para comparar en GA4 y en el panel con el de 0 resultados.
  const avisoFinal = !avisoBusqueda && filteredProperties.length > 0 ? (
    <AvisameAlgoAsi
      placement="listado"
      titulo="¿No está lo que buscás?"
      texto={buscoAlgo
        ? "Dejanos tu correo y te avisamos cuando entre algo así."
        : "Dejanos tu correo y te avisamos cuando entren propiedades nuevas."}
      operacion={buscado.operacion}
      tipo={buscado.tipo}
      presupuesto={textoPresupuesto(buscado.precioMin, buscado.precioMax, buscado.operacion)}
      dormitorios={buscado.dormitoriosMin || null}
      busqueda={searchQuery.trim() || null}
      className="mt-10"
    />
  ) : null;

  return (
    <div className="min-h-screen bg-white">
      <section className="bg-white relative overflow-hidden pt-8 pb-10 md:pt-24 md:pb-12">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 lg:gap-10 items-center lg:pt-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-500/30 bg-primary-500/10 mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />
                <span className="text-primary-500 text-xs font-semibold tracking-widest uppercase">Propiedades</span>
              </div>
              <h1 className="text-3xl md:text-5xl font-black text-gray-900 font-jakarta leading-tight md:leading-[1.1]">
                {tipoLabel ? `${tipoTitulo || tipoLabel} en San Martín de los Andes` : <>Encontrá tu lugar<br />en el sur</>}
              </h1>
              <p className="text-gray-500 text-base mt-3 max-w-md leading-relaxed">
                {tipoLabel ? `Asesoría personalizada y datos reales del mercado local` : "Del centro a la montaña · De la primera casa a la inversión soñada"}
              </p>
            </div>

            {/* Antes esta tarjeta era un degradado rosa con un halo borroso y
                un emoji, justo al lado de la grilla de propiedades. Ahora es
                una caja blanca con borde: el color queda para el texto del
                enlace, que es lo único en lo que hay que hacer clic. */}
            <Link
              href="/vender"
              className="group rounded-2xl border border-gray-200 p-5 lg:w-[320px] transition-colors hover:border-gray-400"
            >
              <p className="text-xs font-semibold text-gray-500 mb-1">¿Tenés una propiedad?</p>
              <p className="text-sm font-semibold text-gray-900 leading-snug">Publicala con nosotros para venderla o alquilarla</p>
              <span className="inline-flex items-center gap-1.5 mt-3 text-xs font-semibold text-rose-600">
                Publicar mi propiedad
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </span>
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="sticky top-[104px] z-30 -mx-4 mb-6 border-y border-gray-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur md:hidden">
          <div className="mb-3 grid grid-cols-2 gap-2">
            {[
              { key: "venta", label: "Comprar" },
              { key: "alquiler_permanente", label: "Alquilar" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => { setModalidadTab(tab.key); setFilter("Todos"); clearFilters(); }}
                className={`min-h-11 rounded-xl border px-3 text-sm font-bold transition-colors ${
                  tabEfectivo === tab.key
                    ? "border-rose-500 bg-rose-50 text-rose-600"
                    : "border-gray-200 bg-white text-gray-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => updateSearch(e.target.value)}
            placeholder="Buscar por barrio, tipo o nombre..."
            className="mb-3 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
          />
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="min-h-11 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-700 outline-none focus:border-rose-500"
            >
              <option value="default">Ordenar</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
            </select>
            <button
              onClick={() => setViewMode(viewMode === "map" ? "list" : "map")}
              className="min-h-11 rounded-xl bg-gray-900 px-4 text-sm font-bold text-white"
            >
              {viewMode === "map" ? "Lista" : "Mapa"}
            </button>
          </div>
        </div>

        <div className="hidden md:flex gap-2 mb-6 border-b border-gray-200">
          {[
            { key: "venta", label: "Comprar" },
            { key: "alquiler_permanente", label: "Alquiler permanente" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => { setModalidadTab(tab.key); setFilter("Todos"); clearFilters(); }}
              className={`px-5 py-2.5 text-sm font-semibold border-b-2 transition-colors -mb-px ${
                tabEfectivo === tab.key
                  ? "border-rose-500 text-rose-500"
                  : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
            Nuestras Propiedades
            {hasActiveFilters && (
              <span className="block text-sm font-normal text-gray-500 md:ml-2 md:inline md:text-lg">
                ({filteredProperties.length} resultados)
              </span>
            )}
          </h2>
          <div className="hidden md:flex gap-2 flex-wrap">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-500 bg-white"
            >
              <option value="default">Ordenar</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
            </select>
            <button
              onClick={() => setViewMode("list")}
              className={`px-4 py-2 rounded-lg font-medium transition ${viewMode === "list" ? "bg-rose-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
            >
              Lista
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={`px-4 py-2 rounded-lg font-medium transition ${viewMode === "map" ? "bg-rose-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
            >
              Mapa
            </button>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center gap-3 mb-4 p-3 bg-rose-50 border border-rose-100 rounded-xl">
            <span className="text-sm text-rose-700 font-medium flex-1">
              {filteredProperties.length === 0
                ? "Sin resultados"
                : `${filteredProperties.length} propiedad${filteredProperties.length !== 1 ? "es" : ""}`}
              {searchQuery && <span> para <strong>“{searchQuery}”</strong></span>}
              {filter !== "Todos" && <span> · Tipo: <strong>{filter}</strong></span>}
            </span>
            <button onClick={clearFilters} className="text-xs text-rose-500 hover:text-rose-700 font-semibold whitespace-nowrap">
              Limpiar filtros
            </button>
          </div>
        )}

        <div className="hidden md:block mb-6">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => updateSearch(e.target.value)}
            placeholder="Buscar por nombre, ubicación o tipo..."
            className="w-full md:w-96 border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
          />
        </div>

        {/* Lo que entendió el buscador, para que la persona vea qué buscó y
            pueda borrar una parte sin reescribir todo. */}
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

        {viewMode === "map" ? (
          <div className="h-[500px] rounded-lg overflow-hidden border">
            <PropertyMap properties={filteredProperties} />
          </div>
        ) : filteredProperties.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProperties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <p className="text-gray-500 text-lg mb-4">No se encontraron propiedades con los filtros seleccionados.</p>
            <button onClick={clearFilters} className="text-rose-500 hover:text-rose-600 font-medium">
              Limpiar filtros y ver todas
            </button>
          </div>
        )}
        {avisoFinal}

      </div>
    </div>
  );
}

// `tipoTitulo` es solo lo que se lee en el H1 (p. ej. «Lotes y terrenos»).
// `tipoLabel` sigue siendo el nombre corto que se registra como demanda.
export default function PropertiesClient({ properties = [], tipoFiltro, tipoLabel, tipoTitulo } = {}) {
  return (
    <PropertiesContent properties={properties} tipoFiltro={tipoFiltro} tipoLabel={tipoLabel} tipoTitulo={tipoTitulo} />
  );
}
