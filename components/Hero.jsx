import Image from "next/image";
import Link from "next/link";
import LuciaEnBanner from "@/components/LuciaEnBanner";

// Portada compacta (01/12/2026). Antes medía 620–760 px: en una notebook
// tapaba la pantalla entera y las propiedades aparecían recién al scrollear.
// Ahora es una franja (~240 px en celular, ~300 px en escritorio): la foto
// sigue como ambientación y la marca, pero lo primero que se ve son las casas.
//
// Salieron el título de inversión ("Invertí con datos…"), que empujaba hacia
// lo que el sitio dejó de ofrecer, el bloque de precios por barrio
// (HeroMercado, que leía datos de la sección de barrios retirada) y el zoom
// lento de la foto, que competía con el catálogo. HeroMercado.jsx sigue en el
// repo sin uso.
export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-slate-950">
      <Image
        src="/portada.webp"
        alt="Paisaje de San Martín de los Andes"
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />

      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,12,18,0.85)_0%,rgba(5,12,18,0.6)_50%,rgba(5,12,18,0.25)_100%)]" />

      <div className="relative mx-auto flex min-h-[240px] max-w-7xl items-center justify-between gap-8 px-4 py-8 sm:min-h-[280px] sm:px-6 lg:min-h-[300px] lg:px-8">
        <div className="w-full max-w-2xl">
          <p className="hero-fade-in mb-3 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.22em] text-white/75 sm:text-xs">
            <span className="h-px w-9 bg-rose-500" aria-hidden="true" />
            Inmobiliaria en San Martín de los Andes
          </p>

          <h1 className="hero-fade-in hero-delay-1 text-3xl font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
            Casas, departamentos y alquileres en San Martín de los Andes
          </h1>

          <p className="hero-fade-in hero-delay-2 mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
            Venta y alquiler permanente, con atención directa y acompañamiento hasta la firma.
          </p>

          <div className="hero-fade-in hero-delay-3 mt-5 flex flex-wrap gap-3">
            <Link
              href="/propiedades"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-bold text-white transition hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              Ver propiedades
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/alquileres"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/35 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition hover:border-white/60 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Ver alquileres
            </Link>
          </div>
        </div>
        <LuciaEnBanner />
      </div>
    </section>
  );
}
