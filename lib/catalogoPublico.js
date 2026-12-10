// Catálogo cacheado para los listados públicos (/propiedades/, /alquileres/ y
// las páginas por tipo).
//
// 10/12/2026 — Esas páginas usan `await connection()` para que los filtros de
// la URL (?type=, ?priceMax=…) se resuelvan en el HTML del servidor. Eso las
// hace dinámicas, y como `getProperties()` consulta Supabase directo, cada
// visita —y cada pasada de Googlebot— esperaba esa consulta. Acá la consulta
// se guarda en la caché de datos de Next/Vercel: la página sigue siendo
// dinámica (los filtros andan igual), pero la base se consulta como mucho una
// vez cada 5 minutos en vez de en cada visita.
//
// Cuánto tarda en verse un cambio:
// - Guardado desde el panel (alta, edición, vendida): al instante, porque
//   `revalidatePublic()` en app/admin/property-actions.js invalida el tag.
// - Cambio hecho directo en Supabase: hasta 5 minutos, lo mismo que ya
//   tardaban la home y las fichas (todas con `revalidate = 300`).
//
// El panel, los correos, Lucía y el resto siguen usando `getProperties()` sin
// caché: necesitan el dato del momento.
import "server-only";
import { unstable_cache } from "next/cache";
import { getProperties } from "@/lib/properties";

export const TAG_CATALOGO = "catalogo";

// Si la consulta falla, unstable_cache no guarda el error: la próxima visita
// vuelve a intentar.
export const getPropertiesCached = unstable_cache(
  () => getProperties(),
  ["catalogo-publico"],
  { revalidate: 300, tags: [TAG_CATALOGO] }
);
