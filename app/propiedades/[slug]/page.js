import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import PropertyDetailClient from "@/components/PropertyDetailClient";
import { getPropertySlug } from "@/data/properties";
import { getPropertyById } from "@/lib/properties";
// Catálogo cacheado (ver lib/catalogoPublico.js): las páginas por tipo no
// esperan a Supabase en cada visita. Las fichas siguen con getPropertyById.
import { getPropertiesCached as getProperties } from "@/lib/catalogoPublico";
import { SITE_URL, canonicalUrl, DEFAULT_OG_IMAGE } from "@/config";
import PropertiesClient from "../PropertiesClient";
import TipoSeoContent from "@/components/TipoSeoContent";
import PropiedadVendida from "@/components/PropiedadVendida";
import { resumenTipo, disponibleEnVenta } from "@/lib/resumenTipo.mjs";

// Refresca desde la base cada 5 minutos. Las propiedades nuevas (no incluidas
// en generateStaticParams) se renderizan bajo demanda gracias a dynamicParams.
export const revalidate = 300;

// Extrae el id numérico del final del slug (o de un slug que sea solo el id).
function idFromSlug(slug) {
  const match = String(slug).match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : null;
}

// `label` es el nombre corto (se registra como demanda en el buscador).
// `titulo` es lo que se lee en el title y el H1 cuando conviene sumar la
// palabra con la que la gente busca: «terreno» se busca tanto como «lote».
const TIPO_MAP = {
  casas:         { tipos: ["Casa"],               label: "Casas",         labelSingular: "casa",         articulo: "una" },
  departamentos: { tipos: ["Departamento", "Monoambiente"], label: "Departamentos", labelSingular: "departamento", articulo: "un" },
  cabanas:       { tipos: ["Cabaña", "Cabañas"],   label: "Cabañas",       labelSingular: "cabaña",       articulo: "una" },
  lotes:         { tipos: ["Lote"],               label: "Lotes",         labelSingular: "lote",         articulo: "un", titulo: "Lotes y terrenos" },
  monoambientes: { tipos: ["Monoambiente"],        label: "Monoambientes", labelSingular: "monoambiente", articulo: "un" },
  ph:            { tipos: ["PH"],                 label: "PH",            labelSingular: "PH",           articulo: "un" },
};

const tituloTipo = (config) => config.titulo || config.label;

// Página por tipo más específica que incluye a una propiedad (un monoambiente
// va a /monoambientes/, no a /departamentos/).
function tipoDePropiedad(property) {
  return Object.keys(TIPO_MAP)
    .filter((slug) => TIPO_MAP[slug].tipos.includes(property.type))
    .sort((a, b) => TIPO_MAP[a].tipos.length - TIPO_MAP[b].tipos.length)[0] || null;
}

const estaRetirada = (p) => p.noDisponible || p.status === "no_disponible";

// Hasta 3 disponibles parecidas a una vendida: primero del mismo tipo y precio
// más cercano; si no alcanzan, se completa con el resto de lo que está en venta.
function similaresA(property, properties) {
  const tipoSlug = tipoDePropiedad(property);
  const tipos = tipoSlug ? TIPO_MAP[tipoSlug].tipos : [property.type];
  const enVenta = properties.filter((p) => p.id !== property.id && disponibleEnVenta(p));
  const cercania = (p) => Math.abs((Number(p.price) || 0) - (Number(property.price) || 0));
  const mismoTipo = enVenta.filter((p) => tipos.includes(p.type)).sort((a, b) => cercania(a) - cercania(b));
  const resto = enVenta.filter((p) => !tipos.includes(p.type)).sort((a, b) => cercania(a) - cercania(b));
  return [...mismoTipo, ...resto].slice(0, 3);
}

export async function generateStaticParams() {
  const properties = await getProperties();
  // Slug descriptivo (canónico) de cada propiedad.
  const publicProperties = properties.filter((p) => !p.vendida && !p.noDisponible && p.status !== "no_disponible");
  const slugParams = publicProperties.map((p) => ({ slug: getPropertySlug(p) }));
  // Id numérico como respaldo: mantiene vivas las URLs viejas ya indexadas
  // (su canonical apunta al slug descriptivo, así que no hay contenido duplicado).
  const idParams = publicProperties.map((p) => ({ slug: String(p.id) }));
  const tipoParams = Object.keys(TIPO_MAP).map((tipo) => ({ slug: tipo }));
  return [...slugParams, ...idParams, ...tipoParams];
}

export async function generateMetadata({ params }) {
  const { slug } = await params;

  // Página por tipo
  const tipoConfig = TIPO_MAP[slug];
  if (tipoConfig) {
    const properties = await getProperties();
    // Solo lo disponible en venta: antes contaba también vendidas y alquileres.
    const { cantidad, precioMin } = resumenTipo(properties, tipoConfig.tipos);
    const titulo = tituloTipo(tipoConfig);
    const plural = slug === "ph" ? "PH" : titulo.toLowerCase();
    const description = cantidad > 0
      ? `${cantidad} ${cantidad === 1 ? tipoConfig.labelSingular : plural} en venta en San Martín de los Andes${precioMin ? `, desde USD ${precioMin.toLocaleString("es-AR")}` : ""}. Precios publicados hoy y asesoría local de Catalán Propiedades.`
      : `${titulo} en venta en San Martín de los Andes, Patagonia. Asesoría local y datos reales del mercado de Catalán Propiedades.`;
    return {
      title: `${titulo} en venta en San Martín de los Andes`,
      description,
      openGraph: {
        title: `${titulo} en venta en San Martín de los Andes — Catalán Propiedades`,
        description: `Encontrá tu ${tipoConfig.labelSingular} ideal en San Martín de los Andes con asesoría de Catalán Propiedades.`,
        url: canonicalUrl(`/propiedades/${slug}`),
        type: "website",
        images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: `${tipoConfig.label} en San Martín de los Andes` }],
      },
      twitter: {
        card: "summary_large_image",
        title: `${titulo} en venta en San Martín de los Andes`,
        description,
        images: [DEFAULT_OG_IMAGE],
      },
      alternates: { canonical: canonicalUrl(`/propiedades/${slug}`) },
    };
  }

  // Página de detalle de propiedad
  const property = await getPropertyById(idFromSlug(slug));
  if (!property || (!property.vendida && estaRetirada(property))) {
    // Inexistente (404) o retirada (redirige a su tipo): nada que indexar.
    return {
      title: "Propiedad no disponible",
      robots: { index: false, follow: false },
    };
  }

  if (property.vendida) {
    // La ficha vendida sigue indexable: conserva el lugar que ya ganó en
    // Google y lo convierte en visitas a lo parecido que está disponible.
    const canonical = canonicalUrl(`/propiedades/${getPropertySlug(property)}`);
    const title = `Vendida: ${property.title}`;
    const description = `Esta ${property.type?.toLowerCase() || "propiedad"} en ${property.location} ya se vendió. Mirá las disponibles más parecidas.`;
    return {
      title,
      description,
      openGraph: { title, description, url: canonical, type: "website", locale: "es_AR", siteName: "Catalán Propiedades" },
      alternates: { canonical },
    };
  }

  const isAlquiler = property.modalidad === "alquiler_permanente";
  const priceText = isAlquiler
    ? `$${property.precioAlquilerARS?.toLocaleString("es-AR")}/mes`
    : `USD ${property.price.toLocaleString()}`;

  const bedroomText = property.bedrooms > 0 ? `${property.bedrooms} dormitorios` : "";
  const areaText = property.area > 0 ? `${property.area} m²` : "";
  const specs = [bedroomText, areaText, property.location].filter(Boolean).join(" · ");

  const seoTitle = `${property.title} - ${priceText}`;
  const seoDescription = `${property.type} en ${property.location}. ${specs}${property.description ? `. ${property.description.slice(0, 120)}...` : "."}`;
  const ogImage = property.image?.startsWith("http") ? property.image : `${SITE_URL}${property.image}`;
  // El canónico siempre apunta al slug descriptivo, aunque la URL actual venga del ID numérico.
  const canonical = canonicalUrl(`/propiedades/${getPropertySlug(property)}`);

  return {
    title: seoTitle,
    description: seoDescription,
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      url: canonical,
      images: [{ url: ogImage, width: 1200, height: 630, alt: property.title }],
      type: "article",
      locale: "es_AR",
      siteName: "Catalán Propiedades",
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDescription,
      images: [ogImage],
    },
    alternates: { canonical },
  };
}

export default async function PropiedadesSlugPage({ params }) {
  const { slug } = await params;

  // Página por tipo
  const tipoConfig = TIPO_MAP[slug];
  if (tipoConfig) {
    // Evita que useSearchParams sustituya todo el catálogo por su fallback.
    // Las fichas individuales conservan su generación estática.
    await connection();
    const breadcrumbJsonLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: canonicalUrl("/") },
        { "@type": "ListItem", position: 2, name: "Propiedades", item: canonicalUrl("/propiedades") },
        { "@type": "ListItem", position: 3, name: tituloTipo(tipoConfig), item: canonicalUrl(`/propiedades/${slug}`) },
      ],
    };
    const properties = await getProperties();
    const otrosTipos = Object.keys(TIPO_MAP)
      .filter((t) => t !== slug)
      .map((t) => ({ slug: t, titulo: tituloTipo(TIPO_MAP[t]) }));
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
        <PropertiesClient properties={properties} tipoFiltro={tipoConfig.tipos} tipoLabel={tipoConfig.label} tipoTitulo={tipoConfig.titulo} />
        <TipoSeoContent
          slug={slug}
          config={tipoConfig}
          resumen={resumenTipo(properties, tipoConfig.tipos)}
          otrosTipos={otrosTipos}
        />
      </>
    );
  }

  // Página de detalle de propiedad — acepta tanto slug descriptivo como ID numérico.
  const property = await getPropertyById(idFromSlug(slug));
  if (!property) notFound();

  if (property.vendida) {
    const tipoSlug = tipoDePropiedad(property);
    const tipoConfigVendida = tipoSlug ? TIPO_MAP[tipoSlug] : null;
    const canonicalVendida = canonicalUrl(`/propiedades/${getPropertySlug(property)}`);
    const breadcrumbVendida = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: canonicalUrl("/") },
        { "@type": "ListItem", position: 2, name: "Propiedades", item: canonicalUrl("/propiedades") },
        { "@type": "ListItem", position: 3, name: property.title, item: canonicalVendida },
      ],
    };
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbVendida) }} />
        <PropiedadVendida
          property={property}
          similares={similaresA(property, await getProperties())}
          tipoHref={tipoSlug ? `/propiedades/${tipoSlug}` : "/propiedades"}
          tipoTexto={tipoConfigVendida ? (tipoSlug === "ph" ? "PH" : tituloTipo(tipoConfigVendida).toLowerCase()) : "propiedades"}
        />
      </>
    );
  }

  // Retirada sin venderse: no se muestra (puede haber sido a pedido del
  // dueño), pero su URL no se pierde en un 404: pasa a la página de su tipo.
  if (estaRetirada(property)) {
    const tipoSlug = tipoDePropiedad(property);
    permanentRedirect(
      property.modalidad === "alquiler_permanente" ? "/alquileres/"
        : tipoSlug ? `/propiedades/${tipoSlug}/` : "/propiedades/"
    );
  }

  const isAlquiler = property.modalidad === "alquiler_permanente";
  const canonical = canonicalUrl(`/propiedades/${getPropertySlug(property)}`);
  const imageUrl = property.image?.startsWith("http") ? property.image : `${SITE_URL}${property.image}`;

  const price = isAlquiler ? property.precioAlquilerARS : property.price;
  const priceCurrency = isAlquiler ? "ARS" : "USD";

  const realEstateListing = {
    "@type": isAlquiler ? "RentalListing" : "RealEstateListing",
    "@id": `${canonical}#listing`,
    name: property.title,
    description: property.description,
    url: canonical,
    image: imageUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: property.location,
      addressLocality: "San Martín de los Andes",
      addressRegion: "Neuquén",
      addressCountry: "AR",
    },
    geo: { "@type": "GeoCoordinates", latitude: -40.1576, longitude: -71.3533 },
    offers: {
      "@type": "Offer",
      price,
      priceCurrency,
      availability: "https://schema.org/InStock",
      ...(isAlquiler && {
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: property.precioAlquilerARS,
          priceCurrency: "ARS",
          unitCode: "MON",
        },
      }),
    },
    ...(property.area > 0 && { floorSize: { "@type": "QuantitativeValue", value: property.area, unitCode: "MTK" } }),
    ...(property.bedrooms > 0 && { numberOfRooms: property.bedrooms }),
    ...(property.bathrooms > 0 && { numberOfBathroomsTotal: property.bathrooms }),
    amenityFeature: property.features?.map((f) => ({ "@type": "LocationFeatureSpecification", name: f })),
  };

  // Product habilita el rich snippet de precio en resultados de Google
  // (RealEstateListing por sí solo no califica para snippet de precio en SERP).
  const productListing = {
    "@type": "Product",
    "@id": `${canonical}#product`,
    name: property.title,
    description: property.description,
    image: imageUrl,
    sku: String(property.id),
    category: property.type,
    brand: { "@type": "Brand", name: "Catalán Propiedades" },
    offers: {
      "@type": "Offer",
      url: canonical,
      price,
      priceCurrency,
      availability: property.alquilada || property.reservada
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      seller: { "@id": `${SITE_URL}/#organization` },
    },
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [realEstateListing, productListing],
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: canonicalUrl("/") },
      { "@type": "ListItem", position: 2, name: "Propiedades", item: canonicalUrl("/propiedades") },
      { "@type": "ListItem", position: 3, name: property.title, item: canonical },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-2 text-sm text-gray-500">
              <Link href="/" className="hover:text-rose-600 transition-colors">Inicio</Link>
              <span>/</span>
              <Link href="/propiedades" className="hover:text-rose-600 transition-colors">Propiedades</Link>
              <span>/</span>
              <span className="text-gray-900 font-medium line-clamp-1">{property.type}</span>
            </nav>
          </div>
        </div>
        <PropertyDetailClient property={property} />
      </div>
    </>
  );
}
