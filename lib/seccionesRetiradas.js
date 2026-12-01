// Secciones que salieron del sitio el 01/12/2026, cuando se redujo a venta y
// alquiler. Sus URLs redirigen (next.config.mjs), pero el índice semántico y
// los bloques de luciaKnowledge todavía pueden tenerlas: este filtro evita que
// Lucía las cite como fuente o mande a alguien a una página que ya no está.
//
// Para volver a publicar una sección: sacarla de acá, de los redirects y
// devolverla al sitemap y al Navbar.
export const SECCIONES_RETIRADAS = [
  "/tasacion",
  "/tasacion-profesional",
  "/precio-m2",
  "/inversiones",
  "/simulador-credito",
  "/desarrollos",
  "/barrios",
  "/experiencia-barrio",
  "/centro-ayuda",
  "/prensa",
];

export function esSeccionRetirada(href) {
  if (!href) return false;
  let path = String(href);
  try {
    if (/^https?:\/\//i.test(path)) path = new URL(path).pathname;
  } catch {
    return false;
  }
  return SECCIONES_RETIRADAS.some((p) => path === p || path.startsWith(`${p}/`));
}
