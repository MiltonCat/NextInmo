import Image from "next/image";
import Link from "next/link";

// Portada compacta (01/12/2026). Antes medía 620–760 px: en una notebook
// tapaba la pantalla entera y las propiedades aparecían recién al scrollear.
// Ahora es una franja (~240 px en celular, ~300 px en escritorio): la foto
// sigue como ambientación y la marca, pero lo primero que se ve son las casas.
//
// Salieron el título de inversión ("Invertí con datos…"), que empujaba hacia
// lo que el sitio dejó de ofrecer, el bloque de precios por barrio
// (HeroMercado, que leía datos de la sección de barrios retirada) y el zoom
// lento de la foto, que competía con el catálogo. HeroMercado.jsx sigue en el
// repo sin uso. Lucía tampoco está acá: desde el 01/12/2026 vive solo en las
// fichas (components/PreguntaleALucia.jsx); LuciaEnBanner.jsx quedó sin uso.
export default function Hero() {
  return (
    <section data-home-hero className="sticky top-0 z-40 bg-white pb-2 pt-[env(safe-area-inset-top,0px)] md:relative md:z-auto md:isolate md:overflow-hidden md:bg-slate-950 md:py-0">
      <Image
        src="/portada.webp"
        alt="Paisaje de San Martín de los Andes"
        fill
        priority
        sizes="100vw"
        className="hidden md:block object-cover object-center"
      />

      <div className="absolute inset-0 hidden md:block bg-[linear-gradient(90deg,rgba(5,12,18,0.85)_0%,rgba(5,12,18,0.6)_50%,rgba(5,12,18,0.25)_100%)]" />

      <div className="relative mx-auto flex max-w-7xl items-center px-4 pt-3 md:min-h-[280px] md:px-6 md:py-8 lg:min-h-[300px] lg:px-8">
        <div className="w-full max-w-2xl">
          <p className="hero-fade-in mb-3 hidden items-center gap-3 text-[11px] font-bold uppercase tracking-[0.22em] text-white/75 md:flex md:text-xs">
            <span className="h-px w-9 bg-rose-500" aria-hidden="true" />
            Inmobiliaria en San Martín de los Andes
          </p>

          <h1 className="max-md:sr-only hero-fade-in hero-delay-1 text-3xl font-extrabold leading-tight tracking-[-0.03em] text-white md:text-4xl lg:text-5xl">
            <span className="md:hidden">San Martín de los Andes</span>
            <span className="hidden md:inline">Casas, departamentos y alquileres en San Martín de los Andes</span>
          </h1>

          <form action="/propiedades/" role="search" aria-label="Buscar propiedades" className="flex min-h-14 items-center justify-center rounded-full border border-gray-200 bg-white px-2 shadow-[0_4px_16px_rgba(0,0,0,0.09)] focus-within:ring-2 focus-within:ring-rose-500 md:hidden">
            <button type="submit" aria-label="Buscar propiedades" className="flex size-11 shrink-0 items-center justify-center rounded-full text-gray-900">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
            </button>
            <input type="search" name="search" aria-label="Nombre, barrio o tipo de propiedad" placeholder="Empezá tu búsqueda" className="w-44 min-w-0 rounded-full bg-transparent py-3 text-base font-medium text-gray-900 outline-none placeholder:text-gray-800" />
          </form>
          <p className="hero-fade-in hero-delay-2 mt-3 hidden max-w-xl text-sm leading-relaxed text-white/80 md:block md:text-base">
            Venta y alquiler permanente, con atención directa y acompañamiento hasta la firma.
          </p>

          <div className="hero-fade-in hero-delay-3 mt-3 hidden flex-wrap gap-2 md:flex md:mt-5 md:gap-3">
            <Link
              href="/propiedades"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-bold text-white transition hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              <span className="md:hidden">Comprar</span><span className="hidden md:inline">Ver propiedades</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/alquileres"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/35 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition hover:border-white/60 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="md:hidden">Alquilar</span><span className="hidden md:inline">Ver alquileres</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Aviso de la portada móvil. Antes lo dibujaba ChatBot (01/12/2026) y
          dependía de que el chat estuviera cargado; ahora es de la portada y
          no tiene nada que ver con Lucía, que solo aparece en las fichas. */}
      {/* Animación en globals.css (.aviso-alquileres): entra, ondea como una
          bandera, las letras pasan de negro al rosa institucional con un
          barrido y a los 5 s se va. Solo CSS: no necesita JavaScript. */}
      <p role="status" className="aviso-alquileres pointer-events-none fixed bottom-[max(84px,calc(76px+env(safe-area-inset-bottom)))] left-4 right-4 z-40 mx-auto w-fit rounded-2xl border border-gray-200 bg-white px-4 py-3 text-center text-sm font-semibold leading-snug shadow-md md:hidden">
        <span className="aviso-alquileres-texto">Los alquileres son permanentes</span>
      </p>
    </section>
  );
}
