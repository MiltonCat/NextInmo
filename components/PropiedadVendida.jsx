import Link from "next/link";
import PropertyCard from "@/components/PropertyCard";
import SuscripcionForm from "@/components/SuscripcionForm";

// Ficha de una propiedad vendida.
//
// 10/12/2026 — Antes una venta devolvía 404: Google sacaba del índice una
// página que ya posicionaba y quien llegaba desde un link viejo se iba. Ahora
// la ficha queda en pie, dice claramente que se vendió (sin precio ni fotos,
// que ya no importan) y ofrece lo parecido que sí está disponible, más la
// alerta de búsqueda para cuando entre algo así.
export default function PropiedadVendida({ property, similares, tipoHref, tipoTexto }) {
  const datos = [
    property.type,
    property.bedrooms > 0 ? `${property.bedrooms} dormitorios` : null,
    property.area > 0 ? `${property.area} m²` : null,
    property.location,
  ].filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-block rounded-full bg-gray-900 px-3 py-1 text-xs font-bold uppercase tracking-widest text-white">
          Vendida
        </span>
        <h1 className="mt-4 text-3xl md:text-4xl font-black text-gray-900 leading-tight">{property.title}</h1>
        <p className="mt-2 text-gray-500">{datos.join(" · ")}</p>
        <p className="mt-6 text-gray-700 leading-relaxed">
          Esta propiedad ya se vendió. Si buscabas algo así, abajo están las disponibles que más se le parecen.
        </p>
      </div>

      {similares.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-bold text-gray-900">Disponibles parecidas</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similares.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
          <Link href={tipoHref} className="mt-6 inline-block font-semibold text-rose-600 hover:text-rose-700">
            Ver {tipoTexto} en venta
          </Link>
        </section>
      )}

      <section className="mt-12 max-w-xl rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
        <h2 className="text-xl font-bold text-gray-900">Te avisamos cuando entre algo parecido</h2>
        <div className="mt-4">
          <SuscripcionForm placement="vendida" />
        </div>
      </section>
    </div>
  );
}
