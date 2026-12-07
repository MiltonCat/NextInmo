import Image from "next/image";
import Link from "next/link";
import Hero from "@/components/Hero";
import CarruselHome from "@/components/CarruselHome";
import { itemDePropiedad } from "@/lib/itemsHome";
import PropertyCard from "@/components/PropertyCard";
import { VISITANTES_PERIODO, PERIODO_TEXTO, DATO_FUENTE } from "@/lib/demandaSitio";
import SuscripcionForm from "@/components/SuscripcionForm";
import TrackedLink from "@/components/TrackedLink";
import TarjetaTasador from "@/components/TarjetaTasador";
import { RELEVADAS_PUBLICO } from "@/lib/mercado";
import { getProperties } from "@/lib/properties";

import { canonicalUrl, DEFAULT_OG_IMAGE, WA_URL } from "@/config";

// Refresca el contenido desde la base cada 5 minutos sin necesidad de redeploy.
export const revalidate = 300;

// El title arranca con la frase exacta de la búsqueda principal
// ("inmobiliaria san martin de los andes", 282 impresiones en 28 días,
// posición ~10). Google le da más peso a lo que está al principio, y ahí es
// donde se juega subir de la posición 10 al top 5.
//
// La description es lo que decide el clic una vez que ya aparecés: repite la
// frase, suma la prueba (años, matrícula, ROI) y recién después el catálogo.
export const metadata = {
  title: "Inmobiliaria en San Martín de los Andes | Catalán Propiedades",
  description: "Inmobiliaria en San Martín de los Andes con +10 años y martillera matriculada. +18% ROI gestionado. Casas, departamentos y lotes en venta y alquiler permanente, con datos reales del mercado.",
  openGraph: {
    title: "Inmobiliaria en San Martín de los Andes | Catalán Propiedades",
    description: "Propiedades en venta y alquiler permanente en San Martín de los Andes, con asesoría local y datos del mercado.",
    url: canonicalUrl("/"),
    type: "website",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Catalán Propiedades — Inmobiliaria en San Martín de los Andes",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Inmobiliaria en San Martín de los Andes | Catalán Propiedades",
    description: "Propiedades en venta y alquiler permanente en San Martín de los Andes, con asesoría local.",
    images: [DEFAULT_OG_IMAGE],
  },
  alternates: {
    canonical: canonicalUrl("/"),
  },
};

export default async function Home() {
  const properties = await getProperties();

  // La home no es un espejo de las primeras filas de la base: es una vidriera.
  // Se respetan el orden editorial (`sort_order`) y solo se eligen propiedades
  // realmente disponibles. La composición es deliberada: un alquiler
  // permanente primero, un monoambiente en venta y una casa en venta.
  const disponibles = properties.filter((property) =>
    !property.vendida &&
    !property.alquilada &&
    !property.reservada &&
    !property.noDisponible &&
    property.status !== "no_disponible"
  );
  // 01/12/2026: la home muestra el catálogo en filas horizontales de tarjetas
  // chicas (estilo "Destinos para vos" de Airbnb): tipos, venta y alquiler.
  // Entran 5–6 por pantalla y todo lo disponible queda a un deslizamiento.
  // 02/12/2026 (pedido de Milton): lo vendido, alquilado o no disponible
  // también se muestra, DESPUÉS de lo disponible y con su cartel. Ocupa lugar
  // en la vidriera y muestra que acá las propiedades se mueven. Los números de
  // "propiedades publicadas" siguen contando solo `disponibles`.
  // «Próximamente» (02/12/2026): tienen su propia fila arriba de todo y no se
  // repiten en las demás. Tampoco cuentan como publicadas.
  const proximamente = disponibles.filter((p) => p.proximamente);
  const fueraDeMercado = properties.filter((p) => !disponibles.includes(p));
  const conVendidas = [...disponibles.filter((p) => !p.proximamente), ...fueraDeMercado];
  const enAlquiler = conVendidas.filter((p) => p.modalidad === "alquiler_permanente");
  const enVenta = conVendidas.filter((p) =>
    p.modalidad !== "alquiler_permanente" && (p.operation === "venta" || p.operation === "ambas")
  );
  // Fila "Esto es para vos": todas las disponibles, en tarjetas chicas, sin
  // precio ni cantidades (pedido de Milton, 01/12/2026): es una vidriera para
  // tentar el clic; el detalle está en la grilla de abajo y en la ficha.
  const itemsParaVos = conVendidas.map((p) => {
    const item = itemDePropiedad(p);
    return { ...item, precio: null };
  });

  return (
    <div>
      <Hero />

      {proximamente.length > 0 && (
        <GrillaHome
          titulo="Próximamente: miralas antes que nadie"
          verTodoHref="/propiedades"
          propiedades={proximamente}
          tuPropiedad="¿La tuya puede ser la próxima?"
        />
      )}
      <CarruselHome titulo="Esto es para vos" items={itemsParaVos} chico />
      <GrillaHome
        titulo="Oportunidades en venta"
        verTodoHref="/propiedades"
        propiedades={enVenta}
        tuPropiedad="¿Querés vender la tuya?"
      />
      <GrillaHome
        titulo="Para alquilar ya"
        verTodoHref="/alquileres"
        propiedades={enAlquiler}
        tuPropiedad="¿Tenés una para alquilar?"
      />

      {/* Franja para propietarios (01/12/2026): la demanda real del sitio contra
          lo que hay publicado. Los dos números son verdaderos: el de visitas
          sale de GA4 (lib/demandaSitio.js) y el de publicadas se cuenta en vivo. */}
      <section className="mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 overflow-hidden rounded-3xl bg-gray-900 p-7 sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-rose-400">Para propietarios</p>
            <h2 className="text-2xl font-black leading-tight text-white sm:text-4xl">
              Hay gente buscando lo que vos tenés
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-gray-300 sm:text-base">
              {VISITANTES_PERIODO} personas entraron a esta web {PERIODO_TEXTO} buscando dónde vivir en
              San Martín de los Andes. Hoy tenemos {disponibles.length - proximamente.length} propiedades publicadas.
              Si la tuya estuviera acá, la estarían viendo.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <TrackedLink
                event="home_intent_sell"
                eventParams={{ intent: "sell", placement: "home_fomo_band", page_path: "/" }}
                href="/vender"
                className="inline-flex items-center justify-center rounded-full bg-rose-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-rose-500"
              >
                Publicar mi propiedad
              </TrackedLink>
              <TrackedLink
                event="whatsapp_click"
                eventParams={{ location: "home_fomo_band" }}
                href={`${WA_URL}?text=${encodeURIComponent("Hola Milton, tengo una propiedad y quiero publicarla con ustedes.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-bold text-white transition hover:border-white/60"
              >
                Hablar con Milton
              </TrackedLink>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-3xl font-black text-white sm:text-4xl">{VISITANTES_PERIODO.replace("más de ", "+")}</p>
              <p className="mt-1 text-xs leading-snug text-gray-400">personas buscando, {PERIODO_TEXTO}</p>
            </div>
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-3xl font-black text-rose-400 sm:text-4xl">{disponibles.length - proximamente.length}</p>
              <p className="mt-1 text-xs leading-snug text-gray-400">propiedades publicadas hoy</p>
            </div>
            <p className="col-span-2 text-[11px] text-gray-500">Fuente de las visitas: {DATO_FUENTE}.</p>
          </div>
        </div>
      </section>

      {/* Entrada guiada: orienta cada visita hacia el recorrido que necesita. */}
      <section className="border-b border-gray-100 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div className="mx-auto mb-7 max-w-2xl text-center">
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-rose-600">
              Empezá por acá
            </p>
            <h2 className="text-2xl font-black leading-tight text-gray-900 sm:text-3xl">
              Comprar, alquilar o vender
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-gray-500 sm:text-base">
              Te ayudamos a encontrar tu próxima propiedad, a alquilar o a vender la que ya tenés.
            </p>
          </div>

          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                event: "home_intent_buy",
                intent: "buy",
                href: "/propiedades",
                number: "01",
                title: "Quiero comprar una propiedad",
                description: "Explorá oportunidades seleccionadas y recibí asesoramiento sobre zonas, precios y documentación.",
                action: "Explorar propiedades",
              },
              {
                event: "home_intent_rent",
                intent: "rent",
                href: "/alquileres",
                number: "02",
                title: "Quiero alquilar",
                description: "Alquileres permanentes en San Martín de los Andes, con requisitos y condiciones claras desde el primer contacto.",
                action: "Ver alquileres",
              },
              {
                event: "home_intent_sell",
                intent: "sell",
                href: "/vender",
                number: "03",
                title: "Quiero vender o alquilar la mía",
                description: "Publicala con nosotros sin costo y te acompañamos hasta la escritura o el contrato.",
                action: "Publicar mi propiedad",
              },
            ].map((option) => (
              <TrackedLink
                key={option.intent}
                event={option.event}
                eventParams={{
                  intent: option.intent,
                  placement: "home_guided_entry",
                  page_path: "/",
                }}
                href={option.href}
                className="group flex min-h-52 flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-rose-200 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
              >
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-xs font-black tracking-widest text-rose-600">{option.number}</span>
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition-colors group-hover:bg-rose-600 group-hover:text-white"
                  >
                    →
                  </span>
                </div>
                <h3 className="text-lg font-black leading-snug text-gray-900">{option.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-500">{option.description}</p>
                <span className="mt-5 text-sm font-bold text-rose-600 group-hover:text-rose-500">
                  {option.action} →
                </span>
              </TrackedLink>
            ))}
            {/* Tasador de m² Patagonia: se abre acá mismo, debajo de las tarjetas. */}
            <TarjetaTasador />
          </div>
        </div>
      </section>

      {/* Bloque diferencial */}
      <section className="border-b border-gray-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <p className="text-rose-600 text-xs font-bold tracking-widest uppercase mb-2">Por qué elegirnos</p>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight mb-3">
                No somos un portal. Somos asesores con datos reales del mercado local.
              </h2>
              <p className="text-gray-500 text-sm leading-relaxed">
                Analizamos {RELEVADAS_PUBLICO} propiedades en San Martín de los Andes para ayudarte a comprar, alquilar o invertir con información concreta, no promedios nacionales.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 lg:gap-10 lg:flex-shrink-0">
              {[
                { valor: RELEVADAS_PUBLICO, label: "Propiedades relevadas" },
                { valor: "10+", label: "Años de experiencia" },
                { valor: "+18%", label: "ROI promedio gestionado" },
              ].map((stat) => (
                <div key={stat.label} className="text-center min-w-[80px]">
                  <p className="text-2xl sm:text-3xl font-black text-gray-900 leading-none">{stat.valor}</p>
                  <p className="text-xs text-gray-400 mt-1 leading-tight">{stat.label}</p>
                </div>
              ))}
              <Link
                href="/nosotros"
                className="text-rose-600 hover:text-rose-500 text-sm font-semibold flex items-center gap-1 transition-colors"
              >
                Conocer más
                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Suscripción — "sé el primero en enterarte" */}
      <section className="border-y border-gray-100 bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-8 lg:py-20">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-rose-600">Radar de propiedades</p>
            <h2 className="text-3xl font-black leading-tight text-gray-900 sm:text-4xl">
              Recibí propiedades que coincidan con tu búsqueda
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-gray-600 sm:text-base">
              Guardá lo que buscás una sola vez. Cuando entre algo compatible, te avisamos por email.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-gray-700">
              {["Alertas según tu tipo y presupuesto", "Oportunidades de San Martín de los Andes", "Podés darte de baja cuando quieras"].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 text-xs font-bold text-rose-600" aria-hidden="true">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.08)] sm:p-7">
            <SuscripcionForm />
          </div>
        </div>
      </section>

      {/* Sección de Confianza y Autoridad */}
      <section className="bg-gray-50 border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <p className="text-rose-600 text-sm font-bold tracking-widest uppercase mb-3">Trayectoria y Confianza</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-6 leading-tight">
                Conocemos cada barrio, cada precio y cada oportunidad de San Martín de los Andes.
              </h2>
              <p className="text-gray-600 text-lg mb-8 leading-relaxed">
                Milton Catalán lleva más de 10 años operando en el mercado inmobiliario de San Martín de los Andes. Cada propiedad que publicamos fue revisada en persona. Cada precio fue validado con datos reales del mercado local.
              </p>
              <div className="flex flex-col sm:flex-row gap-6 mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">Seguridad Jurídica</p>
                    <p className="text-sm text-gray-500">Operaciones transparentes.</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">Visión de Inversión</p>
                    <p className="text-sm text-gray-500">Maximizamos tu retorno.</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="relative">
              <div className="relative aspect-video rounded-2xl overflow-hidden">
                <Image
                  src="/trayectoria.jpeg"
                  alt="San Martín de los Andes — Catalán Propiedades"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover" style={{ objectPosition: 'center 65%' }}
                />
              </div>
              {/* La placa se apoya sobre la foto con un borde, no con una
                  sombra grande: la sombra la hacía flotar y competía con la
                  imagen. */}
              <div className="absolute -bottom-6 -right-6 bg-white border border-gray-200 p-6 rounded-2xl hidden md:block">
                <p className="text-gray-900 text-3xl font-bold mb-1">100%</p>
                <p className="text-gray-500 text-xs font-medium">Atención personalizada</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Operaciones cerradas — prueba social */}
      <section className="bg-white">
        <div className="max-w-7xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-rose-600 text-xs font-bold tracking-widest uppercase mb-2">Resultados reales</p>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight mb-3">
              Operaciones cerradas en San Martín de los Andes
            </h2>
            <p className="text-gray-500 text-sm max-w-xl mx-auto">
              Algunas de las ventas gestionadas por Catalán Propiedades. Cada operación se cerró
              con un precio basado en datos y acompañamiento hasta la escritura.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Sin emoji decorativo arriba de cada operación: el tipo ya está
                escrito abajo, así que el 🏔️ no agregaba dato, solo ruido. */}
            {[
              {
                tipo: "Lote",
                zona: "Vega Maipú",
                precio: "USD 110.000",
                detalle: "Vendido · 2024",
              },
              {
                tipo: "Lote 600 m² · Caleuche",
                zona: "Paseo de los Músicos",
                precio: "USD 30.000",
                detalle: "Vendido · 2020",
              },
              {
                tipo: "Local comercial a estrenar",
                zona: "Centro",
                precio: "USD 200.000",
                detalle: "Vendido · 2025",
              },
              {
                tipo: "Monoambiente en pozo",
                zona: "Centro",
                precio: "USD 105.000",
                detalle: "Vendido · 2020",
              },
            ].map((op) => (
              <div key={`${op.tipo}-${op.precio}`} className="bg-gray-50 border border-gray-100 rounded-2xl p-6 flex flex-col">
                <p className="text-sm font-semibold text-gray-900 leading-snug">{op.tipo}</p>
                <p className="text-xs text-gray-500 mt-0.5 mb-6">{op.zona}</p>
                <p className="text-xl font-bold text-gray-900 mt-auto">{op.precio}</p>
                <p className="text-xs text-gray-500 mt-1">{op.detalle}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-8">
            <Link
              href="/vender"
              className="inline-flex items-center gap-2 text-rose-600 hover:text-rose-500 text-sm font-semibold transition-colors"
            >
              ¿Querés que la próxima sea tu propiedad? Conocé cómo trabajamos
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      {/* CTA doble — compradores y vendedores */}
      <section className="max-w-7xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-gray-900 rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-gray-400 text-xs font-bold tracking-widest uppercase mb-3">Compradores e inquilinos</p>
              <h3 className="text-2xl font-black text-white mb-3 leading-tight">¿Buscás dónde vivir en San Martín de los Andes?</h3>
              <p className="text-gray-400 text-sm leading-relaxed">Mirá las propiedades en venta y los alquileres permanentes disponibles, y escribinos por la que te interese.</p>
            </div>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link href="/propiedades" className="bg-white hover:bg-gray-100 text-gray-900 font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                Ver propiedades
              </Link>
              <Link href="/alquileres" className="bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors border border-white/20">
                Ver alquileres
              </Link>
            </div>
          </div>

          <div className="bg-rose-600 rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-rose-200 text-xs font-bold tracking-widest uppercase mb-3">Propietarios</p>
              <h3 className="text-2xl font-black text-white mb-3 leading-tight">¿Tenés una propiedad para vender o alquilar?</h3>
              <p className="text-rose-100 text-sm leading-relaxed">Vendé o alquilá al precio correcto con datos reales del mercado: difusión profesional y acompañamiento hasta la escritura.</p>
            </div>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link href="/vender" className="inline-block bg-white hover:bg-rose-50 text-rose-600 font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                Quiero vender
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// Grilla fija del catálogo (como estaba antes del 01/12/2026, con PropertyCard),
// con el título de urgencia y una última celda que le habla al propietario.
function GrillaHome({ titulo, verTodoHref, propiedades, tuPropiedad }) {
  if (!propiedades.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 className="text-2xl font-black leading-tight text-gray-900 sm:text-3xl">{titulo}</h2>
        <Link href={verTodoHref} className="inline-flex items-center gap-2 text-sm font-bold text-rose-600 transition-colors hover:text-rose-500">
          Ver todas <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {propiedades.map((property) => (
          <PropertyCard key={property.id} property={property} />
        ))}
        <Link href="/vender" className="group block">
          <div className="flex aspect-[16/10] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-rose-300 bg-rose-50/60 p-6 text-center transition group-hover:border-rose-500 group-hover:bg-rose-50">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600 text-2xl font-bold text-white" aria-hidden="true">+</span>
            <span className="text-base font-bold text-rose-700">Tu propiedad podría estar acá</span>
          </div>
          <div className="pt-3">
            <p className="text-[15px] font-semibold text-gray-900">{tuPropiedad}</p>
            <p className="mt-1 text-sm text-gray-500">Publicala sin costo y la ve todo el que entra a buscar.</p>
          </div>
        </Link>
      </div>
    </section>
  );
}
