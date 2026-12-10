// Resumen de mercado de una página por tipo (/propiedades/casas/, /lotes/…).
//
// 10/12/2026 — Las páginas por tipo apuntan a las búsquedas con más volumen
// («casas en venta en San Martín de los Andes») pero solo mostraban la grilla:
// Google no tenía texto propio para entender ni posicionar la página. Este
// módulo saca de las propiedades publicadas los datos que esa página cuenta en
// texto (cuántas hay, rango y mediana de precio, valor del m²), así el texto
// nunca dice algo que el catálogo no sostiene.
//
// También corrige el conteo de la meta description, que sumaba vendidas y
// alquileres: decía «8 cabañas en venta» cuando se veían 3.
//
// Es .mjs y sin imports de Next para que se pueda testear con `node --test`.

// Disponible para la venta: el mismo criterio que usa el catálogo para no
// contar lo que ya no se puede comprar (vendida, reservada, retirada) ni los
// alquileres permanentes.
export function disponibleEnVenta(p) {
  return (
    !p.vendida &&
    !p.reservada &&
    !p.alquilada &&
    !p.noDisponible &&
    p.status !== "no_disponible" &&
    p.modalidad !== "alquiler_permanente"
  );
}

function mediana(valores) {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(v.length / 2);
  return v.length % 2 ? v[mitad] : Math.round((v[mitad - 1] + v[mitad]) / 2);
}

// Con menos de 3 propiedades con superficie, una mediana del m² es una
// propiedad sola disfrazada de dato de mercado: no se publica.
const MINIMO_PARA_M2 = 3;

export function resumenTipo(properties, tipos) {
  const enVenta = properties.filter((p) => tipos.includes(p.type) && disponibleEnVenta(p));
  const precios = enVenta.map((p) => Number(p.price)).filter((n) => Number.isFinite(n) && n > 0);
  const porM2 = enVenta
    .filter((p) => Number(p.price) > 0 && Number(p.area) > 0)
    .map((p) => Math.round(Number(p.price) / Number(p.area)));

  return {
    propiedades: enVenta,
    cantidad: enVenta.length,
    precioMin: precios.length ? Math.min(...precios) : null,
    precioMax: precios.length ? Math.max(...precios) : null,
    precioMediana: mediana(precios),
    conPrecio: precios.length,
    m2Mediana: porM2.length >= MINIMO_PARA_M2 ? mediana(porM2) : null,
    conSuperficie: porM2.length,
  };
}

export function usd(n) {
  return `USD ${Number(n).toLocaleString("es-AR")}`;
}
