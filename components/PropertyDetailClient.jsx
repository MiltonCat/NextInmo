"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import Lightbox from "@/components/Lightbox";
import PhotoTour from "@/components/PhotoTour";
import VisitScheduler from "@/components/VisitScheduler";
import AvisameProximamente from "@/components/AvisameProximamente";
import PropertyInquiry from "@/components/PropertyInquiry";
import PropertySheet from "@/components/PropertySheet";
import SimuladorCuota from "@/components/SimuladorCuota";
import PreguntaleALucia from "@/components/PreguntaleALucia";
import AvisameAlgoAsi from "@/components/AvisameAlgoAsi";
import { barrioDePropiedad } from "@/lib/barrios";
import { useFavorites } from "@/hooks/useFavorites";
import { useAnalytics } from "@/hooks/useAnalytics";
import { propertyWhatsappMessage, whatsappUrl } from "@/lib/whatsapp";
import { splitPropertyDescription } from "@/lib/propertyDescription";
import { esRemota, normalizeImages, soloFotos, soloVideos } from "@/lib/photoImages";

// Precio de referencia para «algo parecido». El alquiler va en pesos.
function precioParecido(property, isAlquiler) {
  const valor = isAlquiler
    ? Number(property.precioAlquilerARS) || Number(property.price)
    : Number(property.price);
  if (!(valor > 0)) return null;
  return `alrededor de ${isAlquiler ? "$" : "USD"} ${valor.toLocaleString("es-AR")}`;
}

function waLink(property, message = "") {
  return whatsappUrl(message || propertyWhatsappMessage(property));
}

// Ícono de grilla 2x2, el mismo que usa Airbnb en su botón "Mostrar todas las fotos".
function GridIcon() {
  return (
    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
      <rect x="0" y="0" width="6.5" height="6.5" rx="1" />
      <rect x="9.5" y="0" width="6.5" height="6.5" rx="1" />
      <rect x="0" y="9.5" width="6.5" height="6.5" rx="1" />
      <rect x="9.5" y="9.5" width="6.5" height="6.5" rx="1" />
    </svg>
  );
}

function PlayBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v13.72a.5.5 0 00.76.43l11.14-6.86a.5.5 0 000-.86L8.76 4.71a.5.5 0 00-.76.43z" />
    </svg>
  );
}

export default function PropertyDetailClient({ property }) {
  const [tourOpen, setTourOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [inquiry, setInquiry] = useState("");
  const [showScheduler, setShowScheduler] = useState(false);
  const [showInquiry, setShowInquiry] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const { isFavorite, toggle } = useFavorites();
  const { trackPropertyView, trackPropertyInquiry, trackFavoriteToggle, trackWhatsAppClick, trackPropertyShare } = useAnalytics();

  // Track property view on mount
  useEffect(() => {
    if (property) {
      trackPropertyView(property);
    }
  }, [property, trackPropertyView]);

  if (!property) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-4 pt-24">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Propiedad no encontrada</h2>
          <Link href="/propiedades" className="text-rose-600 hover:text-rose-500 underline transition-colors">
            Volver a propiedades
          </Link>
        </div>
      </div>
    );
  }

  // La galería completa viene armada por lib/properties.js como
  // [{ url, category, kind }], sin límite de cantidad. Se vuelve a normalizar
  // acá para cubrir a cualquiera que renderice esta ficha con una propiedad
  // cruda (el respaldo estático, una preview, un test) y no haya pasado por
  // normalize(): así `kind` está siempre, y nunca hay que preguntarse si esta
  // entrada es una foto o un video.
  const allImages = normalizeImages(property.images, [
    property.image,
    property.image1,
    property.image2,
    property.image3,
    property.image4,
  ]);

  // La grilla de arriba y el Lightbox trabajan SOLO con fotos: los dos usan
  // next/image, que con un mp4 no dibuja nada. El video vive en el recorrido,
  // que sí sabe reproducirlo.
  const fotos = soloFotos(allImages);
  const videos = soloVideos(allImages);

  // En la ficha se muestran solo las primeras cinco; el resto vive en el
  // recorrido fotográfico.
  const previewImages = fotos.slice(0, 5);
  const fav = isFavorite(property.id);
  const isAlquiler = property.modalidad === "alquiler_permanente";
  const isLot = /lote|terreno/i.test(property.type || "");

  const operationLabel = {
    venta: "Venta",
    alquiler: "Alquiler permanente",
    ambas: "Venta y Alquiler",
  };

  const handleShare = async () => {
    const url = window.location.href;
    const method = navigator.share ? 'native' : 'copy_link';
    trackPropertyShare(property, method);
    
    if (navigator.share) {
      await navigator.share({ title: property.title, url });
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleInquiry = () => {
    const msg = propertyWhatsappMessage(property, {
      note: inquiry,
      url: window.location.href,
    });
    
    trackPropertyInquiry(property, 'whatsapp');
    trackWhatsAppClick(property, 'property_detail');
    window.open(whatsappUrl(msg), "_blank");
  };

  // Tres niveles, igual que Airbnb:
  //   1. la grilla de la ficha (cinco fotos)
  //   2. → el recorrido fotográfico, agrupado por ambiente
  //   3. → una foto a pantalla completa (el Lightbox de siempre)
  const openTour = () => setTourOpen(true);

  const openPhotoFromTour = (index) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const mobilePriceLabel = isAlquiler
    ? `$ ${property.precioAlquilerARS?.toLocaleString("es-AR") || "-"}`
    : `USD ${property.price?.toLocaleString("es-AR") || "-"}`;
  const mobileActionLabel = property.alquilada
    ? "Opciones similares"
    : property.reservada
      ? "Consultar"
      : isAlquiler
        ? "Consultar"
        : "Me interesa";
  const descriptionText = property.description || "";
  const descriptionParagraphs = splitPropertyDescription(descriptionText);

  const handleMobilePrimaryAction = () => {
    if (isAlquiler || property.alquilada || property.reservada) {
      const message = propertyWhatsappMessage(property, {
        action: property.alquilada || property.reservada ? "similar" : "consultar",
        note: property.reservada ? "¿Sigue disponible o tenés algo similar?" : "",
        url: window.location.href,
      });
      trackPropertyInquiry(property, "whatsapp");
      trackWhatsAppClick(property, "property_detail_mobile");
      window.open(waLink(property, message), "_blank");
      return;
    }
    handleInquiry();
  };

  return (
    <div className="pb-6 lg:pb-0">
      {property.alquilada && (
        <div className="bg-gray-800 text-white text-center py-3 px-4">
          <span className="font-bold tracking-wide text-sm">PROPIEDAD ALQUILADA</span>
          <span className="text-gray-300 text-sm ml-2">— Esta propiedad ya no está disponible. Consultanos por opciones similares.</span>
        </div>
      )}
      {property.proximamente && !property.alquilada && <AvisameProximamente property={property} />}
      {property.reservada && (
        <div className="bg-gray-600 text-white text-center py-3 px-4">
          <span className="font-bold tracking-wide text-sm">PROPIEDAD RESERVADA</span>
          <span className="text-gray-200 text-sm ml-2">— Esta propiedad está reservada. Consultanos por disponibilidad u opciones similares.</span>
        </div>
      )}
      {/* Header */}
      <section className="bg-white pt-5 pb-7 sm:pt-8 md:pt-24 md:pb-8 border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="hidden md:flex items-center gap-2 text-sm text-gray-500 mb-4">
            <Link href="/" className="hover:text-gray-900 transition-colors">Inicio</Link>
            <span>/</span>
            <Link href="/propiedades" className="hover:text-gray-900 transition-colors">Propiedades</Link>
            <span>/</span>
            <span className="text-gray-700 truncate max-w-xs">{property.title}</span>
          </nav>

          <Link href="/propiedades" className="inline-flex items-center gap-1.5 text-rose-600 hover:text-rose-500 mb-5 text-sm transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Volver a propiedades
          </Link>

          <div className="hidden sm:flex gap-2 mb-3">
            <span className="bg-gray-100 text-gray-700 text-xs px-3 py-1 rounded-full border border-gray-200">{property.type}</span>
            <span className="bg-gray-100 text-gray-700 text-xs px-3 py-1 rounded-full border border-gray-200">{operationLabel[property.operation]}</span>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-[1.7rem] sm:text-3xl font-bold text-gray-900 leading-tight break-words">{property.title}</h1>
              <p className="text-gray-500 text-sm mt-1">{property.location}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0 sm:mt-1">
              <button
                onClick={() => {
                  const newFav = !fav;
                  toggle(property.id);
                  trackFavoriteToggle(property, newFav ? 'add' : 'remove');
                }}
                className="flex items-center gap-1.5 border rounded-lg px-3 py-2 text-sm transition"
                style={{ borderColor: fav ? "#6366f1" : "#d1d5db", color: fav ? "#818cf8" : "#6b7280" }}
                aria-label={fav ? "Quitar de favoritos" : "Guardar"}
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill={fav ? "#818cf8" : "none"} stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                </svg>
                <span className="hidden sm:inline">{fav ? "Guardada" : "Guardar"}</span>
              </button>
              <button
                onClick={() => setShowSheet(true)}
                className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-500 hover:border-gray-400 hover:text-gray-700 transition"
                aria-label="Exportar ficha"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 8.25H7.5a2.25 2.25 0 00-2.25 2.25v9a2.25 2.25 0 002.25 2.25h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25H15m0-3l-3-3m0 0l-3 3m3-3V15" />
                </svg>
                <span className="hidden sm:inline">Exportar</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Content */}
      <div className="bg-white">
        <div className="max-w-6xl mx-auto px-4 pt-6 pb-2 sm:px-6 sm:py-8 lg:px-8">

          {/* Gallery - desktop */}
          <div className="relative mb-8 hidden lg:grid grid-cols-4 grid-rows-2 gap-1 h-64 lg:h-80 overflow-hidden rounded-xl">
            <div className="relative col-span-2 row-span-2 bg-gray-100">
              {/* next/image sin `src` tira error y rompe la ficha entera. Antes
                  no pasaba nunca porque una propiedad sin fotos no llegaba a
                  publicarse; ahora puede existir una cargada solo con video. */}
              {previewImages[0]?.url && (
                <Image
                  src={previewImages[0].url}
                  alt={property.title}
                  fill
                  priority
                  unoptimized={esRemota(previewImages[0].url)}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover cursor-pointer hover:opacity-95 transition"
                  onClick={openTour}
                />
              )}
            </div>
            {previewImages.slice(1, 5).map((image, index) => (
              <div key={index} className="relative col-span-1 row-span-1">
                <Image
                  src={image.url}
                  alt={`${property.title} - ${index + 2}`}
                  fill
                  unoptimized={esRemota(image.url)}
                  sizes="25vw"
                  className="object-cover cursor-pointer hover:opacity-95 transition"
                  onClick={openTour}
                />
              </div>
            ))}
            <div className="absolute bottom-4 right-4 flex items-center gap-2">
              {/* El video no entra en la grilla —son todos next/image— así que
                  se anuncia con su propio botón. Sin esto quedaría enterrado
                  adentro del recorrido y no se enteraría nadie. */}
              {videos.length > 0 && (
                <button
                  onClick={openTour}
                  className="inline-flex items-center gap-2 rounded-lg bg-gray-900/90 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:bg-gray-900"
                >
                  <PlayBadgeIcon />
                  Ver video
                </button>
              )}
              <button
                onClick={openTour}
                className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2 text-sm font-semibold text-gray-800 shadow-lg transition hover:bg-white"
              >
                <GridIcon />
                Ver las {fotos.length} fotos
              </button>
            </div>
          </div>

          {/* Gallery - mobile */}
          <div className="lg:hidden mb-6">
            <div className="overflow-x-auto flex gap-1 pb-2 snap-x snap-mandatory">
              {previewImages.map((img, idx) => (
                <div key={idx} className="relative flex-shrink-0 w-full h-64 snap-center">
                  <Image
                    src={img.url}
                    alt={`${property.title} - ${idx + 1}`}
                    fill
                    unoptimized={esRemota(img.url)}
                    priority={idx === 0}
                    sizes="100vw"
                    className="object-cover rounded-xl cursor-pointer"
                    onClick={openTour}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              {videos.length > 0 && (
                <button onClick={openTour} className="flex-1 bg-gray-900 text-white font-semibold py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2">
                  <PlayBadgeIcon />
                  Ver video
                </button>
              )}
              <button onClick={openTour} className="flex-1 border border-gray-200 text-gray-800 font-semibold py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2">
                <GridIcon />
                Ver las {fotos.length} fotos
              </button>
            </div>
          </div>

          {/* Main layout */}
          <div className="lg:grid lg:grid-cols-3 lg:gap-10 lg:items-start">

            {/* Sticky sidebar */}
            <div className="lg:col-span-1 lg:order-last mb-8 lg:mb-0 lg:mt-6 lg:sticky lg:top-[96px] lg:self-start lg:h-fit">
              {/* Panel de contacto. Es la única caja con borde de la ficha —
                  Airbnb también encierra su tarjeta de reserva—, pero adentro
                  no va ninguna caja más: el precio suelto arriba, los datos
                  como filas separadas por líneas finas, y los botones abajo.
                  Antes cada dato tenía su propio recuadro gris o de color, y
                  la caja terminaba pareciendo un tablero. */}
              <div className="border border-gray-200 rounded-2xl p-6 shadow-sm">
                  {isAlquiler ? (
                    <div className="flex flex-col gap-4">
                      <div>
                        <p className="text-3xl font-bold text-gray-900 leading-none">
                          $ {property.precioAlquilerARS?.toLocaleString("es-AR")}
                          <span className="text-base font-normal text-gray-500"> /mes</span>
                        </p>
                      </div>
                      <div className="flex flex-col divide-y divide-gray-100 text-sm">
                        <div className="flex justify-between py-2.5">
                          <span className="text-gray-500">Disponible desde</span>
                          <span className="font-medium text-gray-900">{property.disponibleDesde}</span>
                        </div>
                        <div className="flex justify-between py-2.5">
                          <span className="text-gray-500">Mínimo</span>
                          <span className="font-medium text-gray-900">{property.mesesMinimos} meses</span>
                        </div>
                        {property.bedrooms > 0 && (
                          <div className="flex justify-between py-2.5">
                            <span className="text-gray-500">Dormitorios</span>
                            <span className="font-medium text-gray-900">{property.bedrooms}</span>
                          </div>
                        )}
                        {property.bathrooms > 0 && (
                          <div className="flex justify-between py-2.5">
                            <span className="text-gray-500">Baños</span>
                            <span className="font-medium text-gray-900">{property.bathrooms}</span>
                          </div>
                        )}
                        {property.area > 0 && (
                          <div className="flex justify-between py-2.5">
                            <span className="text-gray-500">Superficie</span>
                            <span className="font-medium text-gray-900">{property.area} m²</span>
                          </div>
                        )}
                        {property.condiciones && (
                          <div className="flex justify-between py-2.5 gap-4">
                            <span className="text-gray-500 shrink-0">Condiciones</span>
                            <span className="text-gray-700 text-xs text-right">{property.condiciones}</span>
                          </div>
                        )}
                      </div>
                      {property.alquilada ? (
                        <a
                          href={waLink(property, propertyWhatsappMessage(property, { action: "similar" }))}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            trackPropertyInquiry(property, "whatsapp");
                            trackWhatsAppClick(property, "property_detail_similar");
                          }}
                          className="block w-full bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 rounded-xl text-center transition"
                        >
                          Consultar por opciones similares
                        </a>
                      ) : property.reservada ? (
                        <a
                          href={waLink(property, propertyWhatsappMessage(property, {
                            action: "similar",
                            note: "¿Sigue disponible o tenés algo similar?",
                          }))}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            trackPropertyInquiry(property, "whatsapp");
                            trackWhatsAppClick(property, "property_detail_reserved");
                          }}
                          className="block w-full bg-gray-600 hover:bg-gray-500 text-white font-semibold py-3 rounded-xl text-center transition"
                        >
                          Consultar disponibilidad
                        </a>
                      ) : (
                        <a
                          href={waLink(property)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            trackPropertyInquiry(property, "whatsapp");
                            trackWhatsAppClick(property, "property_detail_rental");
                          }}
                          className="block w-full bg-rose-600 hover:bg-rose-500 text-white font-semibold py-3 rounded-xl text-center transition"
                        >
                          Consultar disponibilidad
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      <div>
                        <p className="text-3xl font-bold text-gray-900 leading-none">USD {property.price?.toLocaleString("es-AR")}</p>
                      </div>
                      <div className="flex flex-col divide-y divide-gray-100 text-sm">
                        {property.bedrooms > 0 && (
                          <div className="flex justify-between py-2.5">
                            <span className="text-gray-500">Dormitorios</span>
                            <span className="font-medium text-gray-900">{property.bedrooms}</span>
                          </div>
                        )}
                        {property.bathrooms > 0 && (
                          <div className="flex justify-between py-2.5">
                            <span className="text-gray-500">Baños</span>
                            <span className="font-medium text-gray-900">{property.bathrooms}</span>
                          </div>
                        )}
                        {property.area > 0 && (
                          <div className="flex justify-between py-2.5">
                            <span className="text-gray-500">Superficie</span>
                            <span className="font-medium text-gray-900">{property.area} m²</span>
                          </div>
                        )}
                        {property.roi && (
                          <div className="flex justify-between py-2.5">
                            <span className="text-gray-500">ROI estimado</span>
                            <span className="font-medium text-gray-900">~{property.roi}%</span>
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => setShowInquiry(true)}
                        className="block w-full bg-rose-600 hover:bg-rose-500 text-white font-semibold py-3 rounded-xl text-center transition"
                      >
                        Me interesa esta propiedad
                      </button>
                      <button
                        onClick={() => setShowScheduler(true)}
                        className="block w-full border border-gray-200 hover:border-rose-400 hover:text-rose-600 text-gray-700 font-semibold py-3 rounded-xl text-center transition"
                      >
                        Agendar visita
                      </button>
                    </div>
                  )}
                </div>
            </div>

            {/* Main content */}
            <div className="lg:col-span-2">
              <section className="mb-8 pb-8 border-b border-gray-100">
                <h2 className="mb-4 text-lg font-semibold text-gray-800">Descripción</h2>
                {/* La descripción es texto, no fichas. Antes cada párrafo iba
                    dentro de una caja rosa con degradado y un emoji arriba, y
                    leer tres párrafos era leer tres cajas apiladas. El corte en
                    párrafos (splitPropertyDescription) se mantiene: eso sí
                    ayuda a leer. */}
                <div className="space-y-4 font-[family-name:var(--font-plus-jakarta)]">
                  {(descriptionParagraphs.length > 0 ? descriptionParagraphs : [descriptionText]).map((paragraph, index) => (
                    <p
                      key={`${index}-${paragraph.slice(0, 24)}`}
                      className="text-[15px] leading-8 text-gray-700 text-pretty"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>

              <section className="mb-8 pb-8 border-b border-gray-100">
                <h2 className="text-lg font-semibold text-gray-800 mb-3">Características</h2>
                <ul className="grid grid-cols-2 gap-y-2 gap-x-4">
                  {property.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-gray-600 text-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                {/* Lucía vive acá y en ningún otro lugar del sitio: al lado de
                    los datos, que es cuando alguien tiene una duda concreta.
                    Ver components/PreguntaleALucia.jsx. */}
                <div className="mt-5">
                  <PreguntaleALucia property={property} />
                </div>
              </section>

              {!isAlquiler && !isLot && !property.alquilada && property.price > 0 && (
                <section className="mb-8 pb-8 border-b border-gray-100">
                  <SimuladorCuota propertyPrice={property.price} propertyTitle={property.title} compact />
                </section>
              )}

              <div className="grid sm:grid-cols-2 gap-6">
                <div className="border border-gray-200 rounded-xl p-6 flex items-center gap-4">
                  <img src="/Milton.webp" alt="Asesor" loading="lazy" decoding="async" className="w-20 h-20 rounded-full object-cover shrink-0" />
                  <div>
                    <h3 className="font-semibold text-gray-800">Milton</h3>
                    <p className="text-gray-500 text-sm">Asesor inmobiliario</p>
                    <p className="text-gray-600 text-sm mt-1">Te acompaña en la visita, documentación y cierre de la operación.</p>
                  </div>
                </div>
                <div className="border border-gray-200 rounded-xl p-6">
                  <h3 className="font-semibold text-gray-800 mb-1">Consulta rápida</h3>
                  <p className="text-gray-500 text-sm mb-3">Enviá tu consulta por WhatsApp directamente sobre esta propiedad.</p>
                  <textarea
                    value={inquiry}
                    onChange={(e) => setInquiry(e.target.value)}
                    placeholder={`Me interesa "${property.title.slice(0, 40)}...". ¿Está disponible?`}
                    rows={3}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-rose-500 resize-none mb-3"
                  />
                  <button
                    onClick={handleInquiry}
                    className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-2 rounded-lg transition flex items-center justify-center gap-2"
                  >
                    Enviar por WhatsApp
                  </button>
                </div>
              </div>

              {/* «Avisame si entra algo parecido» (10/12/2026). La ficha es
                  donde entra la gente desde Google: si esta no es la indicada,
                  se lleva el aviso en vez de irse sin dejar nada. Lo que se
                  guarda es lo de esta propiedad: tipo, barrio, precio y
                  dormitorios. */}
              {!property.vendida && !property.proximamente && (
                <AvisameAlgoAsi
                  placement="ficha"
                  titulo={property.alquilada || property.reservada
                    ? "Avisame si entra algo parecido"
                    : "¿No es la indicada? Te avisamos si entra algo parecido"}
                  texto="Dejanos tu correo y te escribimos cuando entre una propiedad parecida a esta."
                  operacion={isAlquiler ? "alquiler" : "venta"}
                  tipo={property.type || null}
                  zona={barrioDePropiedad(property)?.nombre || null}
                  presupuesto={precioParecido(property, isAlquiler)}
                  dormitorios={!isLot && Number(property.bedrooms) > 0 ? Number(property.bedrooms) : null}
                  className="mt-6"
                />
              )}
            </div>
          </div>

          <PhotoTour
            images={allImages}
            title={property.title}
            isOpen={tourOpen}
            onClose={() => setTourOpen(false)}
            onOpenPhoto={openPhotoFromTour}
          />
          {/* El Lightbox trabaja con URLs sueltas y se abre desde el recorrido.
              Recibe SOLO fotos, y el índice que manda el recorrido ya viene
              contado sobre esta misma lista (ver photoIndex en PhotoTour). */}
          <Lightbox
            images={fotos.map((img) => img.url)}
            title={property.title}
            isOpen={lightboxOpen}
            onClose={() => setLightboxOpen(false)}
            startIndex={lightboxIndex}
          />
        </div>
      </div>

      {showScheduler && (
        <VisitScheduler property={property} onClose={() => setShowScheduler(false)} />
      )}
      {showInquiry && (
        <PropertyInquiry property={property} onClose={() => setShowInquiry(false)} />
      )}
      {showSheet && (
        <PropertySheet property={property} onClose={() => setShowSheet(false)} />
      )}
      <div className="lg:hidden fixed inset-x-0 bottom-[4.55rem] z-40 border-t border-gray-200 bg-white/95 px-4 py-3 shadow-[0_-10px_30px_rgba(15,23,42,0.12)] backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold uppercase tracking-wide text-gray-400">
              {isAlquiler ? "Alquiler mensual" : "Precio"}
            </p>
            <p className="truncate text-lg font-black text-gray-900">{mobilePriceLabel}</p>
          </div>
          <button
            onClick={handleMobilePrimaryAction}
            className="min-h-12 flex-shrink-0 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white shadow-lg shadow-rose-200"
          >
            {mobileActionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
