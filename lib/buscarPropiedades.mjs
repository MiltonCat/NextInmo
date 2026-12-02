// El buscador del sitio (01/12/2026): portada, catálogo y /alquileres usan
// esta misma función. Antes cada página comparaba la frase ENTERA, letra por
// letra, contra el título: «casa con pileta» daba 0 aunque hubiera casas con
// piscina, y «2 dormitorios centro» o «hasta 200 mil» no se entendían.
//
// Cómo busca ahora:
//   1. Interpreta la frase con el mismo intérprete de Lucía (parseLuciaText):
//      tipo, operación, presupuesto y dormitorios.
//   2. Lo que sobra son palabras sueltas («pileta», «centro», «lago»). Cada una
//      tiene que aparecer en título, barrio, descripción o características, en
//      cualquier orden, con sinónimos del rubro y tolerando una letra mal.
//   3. Ordena por coincidencia.
//   4. Si nada cumple todo, devuelve lo más parecido (`exactos: false`) en vez
//      de una página vacía — salvo que la frase no se parezca a nada.
//
// Pura: sin red ni React. Pruebas en tests/buscarPropiedades.test.mjs.
import { normalizarConsulta, parseLuciaText } from "./luciaAdvisor.mjs";

const norm = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Grupos de palabras que en una publicación significan lo mismo.
const SINONIMOS = [
  ["pileta", "piscina", "pile"],
  ["cochera", "garaje", "garage", "estacionamiento"],
  ["departamento", "depto", "dpto"],
  ["jardin", "parque", "patio", "verde"],
  ["parrilla", "asador", "quincho"],
  ["vista", "vistas", "panoramica"],
  ["lago", "lacar"],
  ["centro", "centrico", "centrica", "centricos"],
  ["calefaccion", "calefaccionado", "losa radiante", "radiadores", "salamandra", "hogar"],
  ["amoblado", "amueblado", "amoblada", "amueblada", "equipado", "equipada"],
  ["mascota", "mascotas", "perro", "perros", "gato"],
  ["nuevo", "nueva", "estrenar", "a estrenar"],
  ["bosque", "arboles", "arboleda"],
];
const GRUPO = new Map();
for (const grupo of SINONIMOS) for (const palabra of grupo) GRUPO.set(palabra, grupo);

// Palabras que no dicen qué se busca.
const VACIAS = new Set(`a al algo alguna alguno algun ante aqui bajo busco buscando busca cerca como con contra
cual de del desde donde el ella en entre es esta este esto hay la las le lo los me mi mis necesito o para por
porfa favor que quiero queria quisiera se sea ser si sin sobre su sus tambien tengo tipo todo todos un una uno
unos unas y ya zona barrio propiedad propiedades inmueble inmuebles opcion opciones san martin andes sma smandes
ver tiene tenga tengan que dormitorio dormitorios habitacion habitaciones ambiente ambientes`.split(/\s+/).filter(Boolean));

// Lo que ya interpretó parseLuciaText: se saca para que no se busque además
// como palabra suelta.
const RE_PRECIO = /\b(?:entre|desde|hasta|mas de|menos de|maximo|minimo|tope)?\s*(?:usd|u\$s|us\$|dolares?|pesos|\$)?\s*\d[\d.,]*(?!\s*(?:dorm|habit|cuarto|ambiente|m2|mts|metros))\s*(?:mil|k|millones?)?(?:\s*(?:y|a|-)\s*(?:usd|u\$s|us\$|dolares?|\$)?\s*\d[\d.,]*\s*(?:mil|k)?)?\s*(?:usd|dolares?|pesos|por mes|mensuales?|al mes)?/g;
const RE_DORM = /\b(?:\d+|un|uno|una|dos|tres|cuatro|cinco|seis)\s*(?:dorm\w*|habit\w*|cuartos?|ambientes?)\b/g;
const RE_TIPO = /\b(?:casas?|departamentos?|deptos?|dptos?|ph|monoambientes?|cabanas?|lotes?|terrenos?)\b/g;
const RE_OPERACION = /\b(?:alquil\w*|venta|vendo|compr\w*|permanentes?|en venta)\b/g;

function preparar(texto) {
  // Plurales de tipo que el intérprete de Lucía no toma («casas»).
  return normalizarConsulta(texto).replace(/\bcasas\b/g, "casa").replace(/\bdepartamentos\b/g, "departamento");
}

const levenshtein1 = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, dif = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++dif > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return dif + (a.length - i) + (b.length - j) <= 1;
};

export function interpretarBusqueda(texto) {
  const bruto = String(texto ?? "").trim();
  if (!bruto) return { vacia: true, filtros: {}, palabras: [], etiquetas: [] };
  const limpio = preparar(bruto);
  const { filters } = parseLuciaText(limpio);

  const filtros = {};
  if (filters.operacion === "alquiler") filtros.operacion = "alquiler";
  else if (/\b(venta|vendo|compr\w*)\b/.test(limpio)) filtros.operacion = "venta";
  if (filters.types?.length) filtros.tipos = filters.types;
  if (filters.minPrice) filtros.precioMin = filters.minPrice;
  if (filters.maxPrice) filtros.precioMax = filters.maxPrice;
  if (Number.isFinite(filters.minBedrooms)) filtros.dormitoriosMin = filters.minBedrooms;

  // Dormitorios antes que precio: si no, el «2» de «2 dormitorios» se lee
  // como un monto y queda «dormitorios» suelto.
  const resto = limpio.replace(RE_DORM, " ").replace(RE_PRECIO, " ").replace(RE_TIPO, " ").replace(RE_OPERACION, " ");
  const palabras = [...new Set(
    resto.split(/[^a-z0-9ñ]+/).filter((p) => p && !VACIAS.has(p) && !/^\d+$/.test(p) && (p.length >= 3))
  )];

  const etiquetas = [];
  if (filtros.operacion) etiquetas.push({ clave: "operacion", texto: filtros.operacion === "alquiler" ? "Alquiler" : "Venta" });
  if (filtros.tipos) etiquetas.push({ clave: "tipo", texto: [...new Set(filtros.tipos.map((t) => (t === "Cabañas" ? "Cabaña" : t)))].join(" o ") });
  if (filtros.dormitoriosMin !== undefined) {
    etiquetas.push({ clave: "dormitorios", texto: filtros.dormitoriosMin === 0 ? "Monoambiente" : `${filtros.dormitoriosMin}+ dorm` });
  }
  const plata = (n) => n.toLocaleString("es-AR");
  if (filtros.precioMin && filtros.precioMax) etiquetas.push({ clave: "precio", texto: `${plata(filtros.precioMin)} a ${plata(filtros.precioMax)}` });
  else if (filtros.precioMax) etiquetas.push({ clave: "precio", texto: `hasta ${plata(filtros.precioMax)}` });
  else if (filtros.precioMin) etiquetas.push({ clave: "precio", texto: `desde ${plata(filtros.precioMin)}` });
  for (const p of palabras) etiquetas.push({ clave: `palabra:${p}`, texto: p });

  return { vacia: false, filtros, palabras, etiquetas };
}

// ¿Va al catálogo o se la contesta Lucía? (02/12/2026). El buscador de la
// barra hace las dos cosas. Va al catálogo solo lo que es claramente una
// búsqueda: trae algo que recorta el catálogo (tipo, operación, precio,
// dormitorios) y no es una pregunta. Todo lo demás —«hola», «qué barrio es
// tranquilo», «pileta», un barrio suelto— lo contesta Lucía, que además
// busca en el catálogo cuando hace falta. Antes decidía al revés (pregunta →
// Lucía, resto → catálogo) y «hola» terminaba en el listado.
//
// Además, todo lo que sobra después de los filtros tiene que ser vocabulario
// de publicación («pileta», «centro», «vista»). Si sobra conversación
// («ayudame a buscar casa», «dame opciones de casas», «casa para mi
// familia»), la persona está pidiendo ayuda y la contesta Lucía.
const VOCABULARIO_CATALOGO = new Set([
  ...GRUPO.keys(),
  "balcon", "terraza", "quincho", "chimenea", "lavadero", "baulera", "suite", "dependencia",
  "luminoso", "luminosa", "amplio", "amplia", "grande", "chico", "chica", "comodo", "comoda",
  "planta", "plantas", "piso", "pisos", "duplex", "loft", "frente", "contrafrente", "esquina",
  "costa", "costanera", "montana", "cerro", "rio", "arroyo", "chapelco", "lolog", "quila", "quina",
  "usado", "usada", "reciclado", "reciclada", "construccion", "pozo", "escritura", "financiacion", "credito",
]);

export function esBusquedaDeCatalogo(texto, { pareceConsulta } = {}) {
  const interp = interpretarBusqueda(texto);
  if (interp.vacia) return false;
  if (pareceConsulta && pareceConsulta(texto)) return false;
  if (Object.keys(interp.filtros).length === 0) return false;
  return interp.palabras.every((p) => VOCABULARIO_CATALOGO.has(p));
}

// Saca de la frase lo que corresponde a una etiqueta, para que la persona
// pueda borrarla y la búsqueda se rehaga sin eso. Trabaja sobre el texto
// normalizado (sin acentos): es lo que vuelve al buscador.
export function quitarEtiqueta(texto, clave) {
  let t = preparar(texto);
  if (clave === "precio") t = t.replace(RE_PRECIO, " ");
  else if (clave === "dormitorios") t = t.replace(RE_DORM, " ").replace(/\bmonoambientes?\b/g, " ");
  else if (clave === "tipo") t = t.replace(RE_TIPO, " ");
  else if (clave === "operacion") t = t.replace(RE_OPERACION, " ");
  else if (clave.startsWith("palabra:")) {
    const p = clave.slice(8).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    t = t.replace(new RegExp(`\\b${p}\\b`, "g"), " ");
  }
  return t.replace(/\s+/g, " ").trim();
}

// ── Coincidencia ────────────────────────────────────────────────────────────
const esAlquiler = (p) => p.modalidad === "alquiler_permanente";
const precioDe = (p) => {
  const n = Number(esAlquiler(p) ? p.precioAlquilerARS : p.price);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const tiposIguales = (p, tipos) => {
  const t = norm(p.type);
  return tipos.some((x) => {
    const y = norm(x);
    return t === y || (y === "departamento" && t === "monoambiente") || (y === "cabana" && t === "cabanas");
  });
};

// «A pocos minutos del centro» o «cerca del centro» describen una casa que NO
// está en el centro (02/12/2026: «departamento en el centro» traía los PH de
// San Fernando por eso). Para las palabras de ubicación se borran esas frases
// de cercanía antes de buscar.
const UBICACION = new Set(GRUPO.get("centro"));
const RE_CERCANIA = /\b(?:del|al|hacia el|desde el|cerca de|cercano a|cercana a)\s+(?:centro|centrico|centrica)\b/g;

function textoDe(p) {
  const texto = norm([p.title, p.type, p.location, p.barrio, p.description, ...(Array.isArray(p.features) ? p.features : [])].join(" "));
  const sinCercania = texto.replace(RE_CERCANIA, " ");
  const separar = (t) => new Set(t.split(/[^a-z0-9ñ]+/).filter(Boolean));
  return { texto, palabras: separar(texto), sinCercania: { texto: sinCercania, palabras: separar(sinCercania) } };
}

function contienePalabra(docCompleto, palabra) {
  const doc = UBICACION.has(palabra) ? docCompleto.sinCercania : docCompleto;
  const variantes = new Set([palabra, ...(GRUPO.get(palabra) || [])]);
  if (palabra.endsWith("es") && palabra.length > 4) variantes.add(palabra.slice(0, -2));
  if (palabra.endsWith("s") && palabra.length > 3) variantes.add(palabra.slice(0, -1));
  for (const v of [...variantes]) for (const s of GRUPO.get(v) || []) variantes.add(s);
  for (const v of variantes) if (new RegExp(`\\b${v}`).test(doc.texto)) return true;
  // Tolerancia a una letra mal solo para palabras que el buscador no conoce
  // («deparamento»). Una palabra conocida como «centro» se busca tal cual: si
  // no, «dentro» la cumplía (02/12/2026).
  if (palabra.length >= 5 && !GRUPO.has(palabra)) {
    for (const w of doc.palabras) if (w[0] === palabra[0] && levenshtein1(w, palabra)) return true;
  }
  return false;
}

function evaluar(p, interp, doc) {
  const f = interp.filtros;
  const precio = precioDe(p);
  const cumple = {
    tipo: !f.tipos || tiposIguales(p, f.tipos),
    precio: (!f.precioMax || (precio !== null && precio <= f.precioMax)) && (!f.precioMin || (precio !== null && precio >= f.precioMin)),
    dormitorios: f.dormitoriosMin === undefined || Number(p.bedrooms) >= f.dormitoriosMin,
  };
  const halladas = interp.palabras.filter((w) => contienePalabra(doc, w));
  let puntos = 0;
  if (f.tipos && cumple.tipo) puntos += 30;
  if ((f.precioMax || f.precioMin) && cumple.precio) puntos += 20;
  if ((f.precioMax || f.precioMin) && !cumple.precio && precio && f.precioMax && precio <= f.precioMax * 1.2) puntos += 8;
  if (f.dormitoriosMin !== undefined && cumple.dormitorios) puntos += Number(p.bedrooms) === f.dormitoriosMin ? 20 : 15;
  puntos += halladas.length * 15;
  const exacto = cumple.tipo && cumple.precio && cumple.dormitorios && halladas.length === interp.palabras.length;
  return { exacto, puntos, cumpleTipo: cumple.tipo };
}

// `propiedades` ya viene recortada por la página (tab de venta/alquiler,
// tipo de la URL). Devuelve las que coinciden, ordenadas por coincidencia.
export function buscarPropiedades(propiedades = [], texto = "", { maxParecidas = 6 } = {}) {
  const interp = interpretarBusqueda(texto);
  if (interp.vacia) return { interpretacion: interp, resultados: propiedades, exactos: true };

  const operacion = interp.filtros.operacion;
  const base = operacion
    ? propiedades.filter((p) => (operacion === "alquiler" ? esAlquiler(p) : !esAlquiler(p)))
    : propiedades;

  const evaluadas = base.map((p, orden) => ({ p, orden, ...evaluar(p, interp, textoDe(p)) }));
  const exactas = evaluadas.filter((e) => e.exacto).sort((a, b) => b.puntos - a.puntos || a.orden - b.orden);
  if (exactas.length) return { interpretacion: interp, resultados: exactas.map((e) => e.p), exactos: true };

  // Lo más parecido: respeta el tipo si lo pidió (quien busca casa no quiere
  // un lote) y exige que algo coincida. Una frase que no se parece a nada
  // devuelve vacío, y la página muestra el mensaje de sin resultados.
  const parecidas = evaluadas
    .filter((e) => e.puntos > 0 && e.cumpleTipo)
    .sort((a, b) => b.puntos - a.puntos || a.orden - b.orden)
    .slice(0, maxParecidas);
  return { interpretacion: interp, resultados: parecidas.map((e) => e.p), exactos: false };
}
