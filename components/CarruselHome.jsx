"use client";
import { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useFavorites } from "@/hooks/useFavorites";
import { esRemota } from "@/lib/photoImages";

// Filas horizontales de tarjetas chicas para la home (01/12/2026), al estilo
// de "Destinos para vos" de Airbnb: entran 5–6 por pantalla en vez de 3, y la
// fila se recorre con flechas (escritorio) o deslizando (celular).
//
// `items` ya viene armado desde el servidor (lib/itemsHome.js); este
// componente solo dibuja.
// Cada item: { key, href, image, titulo, subtitulo, precio?, propertyId? }.

function Flecha({ dir, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === "izq" ? "Anteriores" : "Siguientes"}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 transition hover:border-gray-400 hover:shadow-sm"
    >
      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d={dir === "izq" ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}

function Corazon({ propertyId }) {
  const { isFavorite, toggle } = useFavorites();
  const fav = isFavorite(propertyId);
  return (
    <button
      type="button"
      aria-label={fav ? "Quitar de favoritos" : "Guardar en favoritos"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(propertyId);
        if (!fav) window.dispatchEvent(new CustomEvent("favorite-added"));
      }}
      className="absolute right-2.5 top-2.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] transition hover:scale-110"
    >
      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 24 24" fill={fav ? "#E11D48" : "rgba(0,0,0,0.25)"} stroke="white" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
      </svg>
    </button>
  );
}

// Tarjeta final de cada fila (01/12/2026): le habla al propietario en el
// lugar donde se ve que el catálogo es corto. Lleva a /vender.
function TarjetaTuPropiedad({ ancho, texto }) {
  return (
    <Link href="/vender" className={`group ${ancho} shrink-0 snap-start`}>
      <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-rose-300 bg-rose-50/60 p-4 text-center transition group-hover:border-rose-500 group-hover:bg-rose-50">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 text-xl font-bold text-white" aria-hidden="true">+</span>
        <span className="text-sm font-bold leading-snug text-rose-700">Tu propiedad podría estar acá</span>
      </div>
      <p className="mt-2 text-sm font-semibold leading-snug text-gray-900 line-clamp-1">{texto}</p>
      <p className="text-[13px] leading-snug text-gray-500 line-clamp-1">Publicala sin costo</p>
    </Link>
  );
}

export default function CarruselHome({ titulo, verTodoHref, items, chico = false, tuPropiedad = null }) {
  const filaRef = useRef(null);
  if (!items?.length) return null;

  const mover = (sentido) => {
    const fila = filaRef.current;
    if (!fila) return;
    fila.scrollBy({ left: sentido * fila.clientWidth * 0.8, behavior: "smooth" });
  };

  // Tamaño de las tarjetas promocionales de Airbnb ("Destinos para vos"):
  // chicas y casi cuadradas. La fila es la promoción de arriba; el catálogo
  // va abajo en la grilla fija de PropertyCard.
  const ancho = chico ? "w-[112px] sm:w-[124px]" : "w-[132px] sm:w-[156px]";

  return (
    <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
      <div className="mb-3 flex items-center justify-between gap-4">
        {verTodoHref ? (
          <Link href={verTodoHref} className="group inline-flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">{titulo}</h2>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-gray-700 transition group-hover:bg-gray-200" aria-hidden="true">→</span>
          </Link>
        ) : (
          <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">{titulo}</h2>
        )}
        <div className="hidden gap-2 sm:flex">
          <Flecha dir="izq" onClick={() => mover(-1)} />
          <Flecha dir="der" onClick={() => mover(1)} />
        </div>
      </div>

      <div
        ref={filaRef}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          // Lo vendido o no disponible se muestra pero no se abre, igual que
          // en el catálogo (PropertyCard): su ficha no existe.
          const Contenedor = item.cartel && item.cartel !== "Reservada" && item.cartel !== "Alquilada" ? "div" : Link;
          return (
          <Contenedor key={item.key} {...(Contenedor === Link ? { href: item.href } : { "aria-label": `${item.titulo} — ${item.cartel}` })} className={`group ${ancho} shrink-0 snap-start`}>
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-gray-100">
              {item.image && (
                <Image
                  src={item.image}
                  alt={item.titulo}
                  fill
                  unoptimized={esRemota(item.image)}
                  sizes="160px"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              )}
              {item.cartel && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-[11px] font-black uppercase tracking-[0.18em] text-white">
                  {item.cartel}
                </span>
              )}
              {item.propertyId != null && <Corazon propertyId={item.propertyId} />}
            </div>
            <p className="mt-2 text-sm font-semibold leading-snug text-gray-900 line-clamp-1">{item.titulo}</p>
            {item.subtitulo && <p className="text-[13px] leading-snug text-gray-500 line-clamp-1">{item.subtitulo}</p>}
            {item.precio && <p className="mt-0.5 text-[13px] font-semibold text-gray-900">{item.precio}</p>}
          </Contenedor>
          );
        })}
        {tuPropiedad && <TarjetaTuPropiedad ancho={ancho} texto={tuPropiedad} />}
      </div>
    </section>
  );
}
