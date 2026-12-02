import { getPropertySlug } from "@/data/properties";

// Arma los items de las filas de la home (components/CarruselHome.jsx).
// Vive fuera del componente porque se llama desde app/page.js, que corre en el
// servidor: una función exportada de un archivo "use client" no se puede
// invocar desde el servidor.
export function itemDePropiedad(property) {
  const alquiler = property.modalidad === "alquiler_permanente";
  const dorm = property.bedrooms > 0 ? ` · ${property.bedrooms} dorm` : "";
  const precio = alquiler
    ? property.precioAlquilerARS ? `$ ${property.precioAlquilerARS.toLocaleString("es-AR")} /mes` : null
    : property.price ? `USD ${property.price.toLocaleString("es-AR")}` : null;
  return {
    key: property.id,
    href: `/propiedades/${getPropertySlug(property)}`,
    image: property.image,
    titulo: `${property.type || "Propiedad"}${dorm}`,
    subtitulo: property.location,
    precio,
    propertyId: property.id,
    // Cartel sobre la foto para lo que ya no está en el mercado.
    cartel: property.vendida
      ? "Vendida"
      : property.alquilada
        ? "Alquilada"
        : property.noDisponible || property.status === "no_disponible"
          ? "No disponible"
          : property.reservada ? "Reservada" : null,
  };
}
