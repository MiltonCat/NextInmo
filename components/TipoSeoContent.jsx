import Link from "next/link";
import { canonicalUrl } from "@/config";
import { getPropertySlug } from "@/data/properties";
import { usd } from "@/lib/resumenTipo.mjs";

// Texto propio de cada página por tipo, renderizado en el servidor debajo de
// la grilla. Todo número sale de `resumen` (lib/resumenTipo.mjs), que se
// calcula con las propiedades publicadas en el momento: si el catálogo cambia,
// el texto cambia con él. Ver el porqué en ese archivo.
export default function TipoSeoContent({ slug, config, resumen, otrosTipos }) {
  const { cantidad, precioMin, precioMax, precioMediana, conPrecio, m2Mediana, conSuperficie } = resumen;
  const titulo = config.titulo || config.label;
  const plural = slug === "ph" ? "PH" : titulo.toLowerCase();
  const unaUn = `${config.articulo} ${config.labelSingular}`;
  const m2Texto = slug === "lotes" ? "el m² de terreno" : "el m²";

  const preguntas = [];
  if (conPrecio > 0) {
    preguntas.push({
      p: `¿Cuánto cuesta ${unaUn} en San Martín de los Andes?`,
      r:
        conPrecio === 1
          ? `Hoy hay una publicación con precio: ${usd(precioMin)}.`
          : `Hoy hay ${conPrecio} publicaciones con precio, de ${usd(precioMin)} a ${usd(precioMax)}.` +
            (conPrecio >= 3 ? ` El precio mediano es ${usd(precioMediana)}.` : ""),
    });
  }
  if (m2Mediana) {
    preguntas.push({
      p: `¿Cuánto vale ${m2Texto}?`,
      r: `Con ${conSuperficie} publicaciones que informan superficie, la mediana es ${usd(m2Mediana)} por m². Es precio de oferta, no de cierre: sirve para ubicarse, no para tasar.`,
    });
  }

  const itemListJsonLd = cantidad > 0 && {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${titulo} en venta en San Martín de los Andes`,
    numberOfItems: cantidad,
    itemListElement: resumen.propiedades.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: canonicalUrl(`/propiedades/${getPropertySlug(p)}`),
      name: p.title,
    })),
  };

  return (
    <section className="border-t border-gray-100 bg-white">
      {itemListJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }} />
      )}
      <div className="max-w-3xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900">
          {titulo} en venta en San Martín de los Andes: qué hay hoy
        </h2>
        <p className="mt-3 text-gray-600 leading-relaxed">
          {cantidad > 0
            ? `Hoy hay ${cantidad} ${cantidad === 1 ? config.labelSingular : plural} disponible${cantidad === 1 ? "" : "s"} para la venta en Catalán Propiedades. Los datos de esta página salen de esas publicaciones y se actualizan solos cuando entra o sale una.`
            : `Hoy no tenemos ${plural} disponibles para la venta. Mirá el resto del catálogo o escribinos qué estás buscando.`}
        </p>

        {preguntas.length > 0 && (
          <div className="mt-8 divide-y divide-gray-100 border-y border-gray-100">
            {preguntas.map((q) => (
              <div key={q.p} className="py-4">
                <h3 className="font-semibold text-gray-900">{q.p}</h3>
                <p className="mt-1 text-gray-600 leading-relaxed">{q.r}</p>
              </div>
            ))}
          </div>
        )}

        <nav className="mt-8" aria-label="Otros tipos de propiedad">
          <p className="text-sm font-semibold text-gray-500">Otros tipos en venta</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {otrosTipos.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/propiedades/${t.slug}`}
                  className="inline-block rounded-full border border-gray-200 px-3 py-1.5 text-sm text-gray-700 hover:border-gray-400"
                >
                  {t.titulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
