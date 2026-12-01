// Normaliza una búsqueda que manda el navegador antes de guardarla en
// public.busquedas (scripts/setup-busquedas.mjs). Es una función pura —sin
// red ni Supabase— para poder probarla (tests/busquedas.test.mjs).
//
// Todo llega del navegador, así que se valida campo por campo: lo que no
// cumple queda en null, y una búsqueda sin nada que la distinga (listado sin
// texto ni filtros) no se guarda, porque no dice qué quería la persona.

const ORIGENES = new Set(["catalogo", "alquileres"]);
const OPERACIONES = new Set(["venta", "alquiler"]);
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Mismo criterio que lib/luciaPreguntas.js: se guarda QUÉ se busca, no quién.
// Un precio con separador de miles se conserva; una tira de 8+ dígitos es un
// teléfono y se tapa.
const RE_MAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const RE_NUMERO_LARGO = /\+?\d[\d\s.\-()]{5,}\d/g;
const RE_PRECIO = /^\+?\d{1,3}(?:[.,]\d{3})+$/;

export function limpiarTextoBusqueda(texto) {
  const base = String(texto ?? "").trim();
  if (!base) return null;
  const limpio = base
    .replace(RE_MAIL, "[mail]")
    .replace(RE_NUMERO_LARGO, (m) =>
      !RE_PRECIO.test(m.trim()) && m.replace(/\D/g, "").length >= 8 ? "[número]" : m
    )
    .replace(/\s+/g, " ")
    .slice(0, 200)
    .trim();
  return limpio || null;
}

function entero(valor, { min = 0, max = 1_000_000_000 } = {}) {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Math.trunc(Number(valor));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function bool(valor) {
  return valor === true ? true : valor === false ? false : null;
}

function corto(valor, max) {
  const texto = String(valor ?? "").trim();
  return texto ? texto.slice(0, max) : null;
}

export function normalizarBusqueda(body) {
  if (!body || typeof body !== "object") return null;
  if (!ORIGENES.has(body.origen)) return null;
  const resultados = entero(body.resultados, { max: 100_000 });
  if (resultados === null) return null;

  const tipo = corto(body.tipo, 40);
  const fila = {
    origen: body.origen,
    operacion: OPERACIONES.has(body.operacion) ? body.operacion : null,
    tipo: tipo && tipo.toLowerCase() !== "todos" ? tipo : null,
    texto: limpiarTextoBusqueda(body.texto),
    precio_min: entero(body.precioMin),
    precio_max: entero(body.precioMax),
    dormitorios_min: entero(body.dormitoriosMin, { max: 20 }),
    metros_min: entero(body.metrosMin, { max: 1_000_000 }),
    piscina: bool(body.piscina),
    cochera: bool(body.cochera),
    resultados,
    visita_id: RE_UUID.test(String(body.visitaId || "")) ? String(body.visitaId).toLowerCase() : null,
    page_path: corto(body.pagePath, 240),
    interno: body.interno === true,
  };

  const distingue = fila.texto || fila.tipo || fila.precio_min !== null || fila.precio_max !== null ||
    fila.dormitorios_min !== null || fila.metros_min !== null || fila.piscina !== null || fila.cochera !== null;
  return distingue ? fila : null;
}
