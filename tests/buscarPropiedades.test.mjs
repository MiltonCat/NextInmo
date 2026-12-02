import test from "node:test";
import assert from "node:assert/strict";
import { buscarPropiedades, interpretarBusqueda, quitarEtiqueta } from "../lib/buscarPropiedades.mjs";

// Catálogo de prueba con la forma real de `properties` (no son datos reales).
const CATALOGO = [
  { id: 1, title: "Casa con piscina en barrio privado", type: "Casa", modalidad: "venta", operation: "venta", price: 790000, bedrooms: 4, location: "Chapelco Golf", description: "Amplio parque.", features: ["Piscina", "Garaje", "Jardín"] },
  { id: 2, title: "Departamento céntrico", type: "Departamento", modalidad: "alquiler_permanente", operation: "alquiler", precioAlquilerARS: 1100000, bedrooms: 2, location: "Centro", description: "A metros de la costanera.", features: ["Estacionamiento", "Calefacción central"] },
  { id: 3, title: "Casa con amplio lote en Vega Maipú", type: "Casa", modalidad: "venta", operation: "venta", price: 180000, bedrooms: 2, location: "Vega Maipú", description: "Casa luminosa con jardín.", features: ["Jardín", "Parrilla"] },
  { id: 4, title: "Lote de 900 m2 en Caleuche", type: "Lote", modalidad: "venta", operation: "venta", price: 60000, bedrooms: 0, location: "Caleuche", description: "Lote con vista al cerro.", features: [] },
  { id: 5, title: "Monoambiente en el centro", type: "Monoambiente", modalidad: "venta", operation: "venta", price: 95000, bedrooms: 0, location: "Centro", description: "Ideal inversión.", features: [] },
];
const ids = (r) => r.resultados.map((p) => p.id);

test("«casa con pileta» encuentra la casa con piscina (sinónimo, sin frase literal)", () => {
  const r = buscarPropiedades(CATALOGO, "casa con pileta");
  assert.equal(r.exactos, true);
  assert.deepEqual(ids(r), [1]);
});

test("«2 dormitorios centro» entiende dormitorios y barrio", () => {
  const r = buscarPropiedades(CATALOGO, "2 dormitorios centro");
  assert.deepEqual(ids(r), [2]);
});

test("«casa hasta 200 mil» entiende presupuesto", () => {
  const r = buscarPropiedades(CATALOGO, "casa hasta 200 mil");
  assert.deepEqual(ids(r), [3]);
});

test("«cochera» encuentra «Garaje» y «Estacionamiento»", () => {
  assert.deepEqual(ids(buscarPropiedades(CATALOGO, "cochera")).sort(), [1, 2]);
});

test("tolera una letra mal: «deparamento»", () => {
  assert.deepEqual(ids(buscarPropiedades(CATALOGO, "deparamento centrico")), [2]);
});

test("«alquiler» deja solo alquileres; «casas» en plural es tipo casa", () => {
  assert.deepEqual(ids(buscarPropiedades(CATALOGO, "alquiler")), [2]);
  assert.deepEqual(ids(buscarPropiedades(CATALOGO, "casas")).sort(), [1, 3]);
});

test("sin exacto devuelve lo más parecido respetando el tipo", () => {
  const r = buscarPropiedades(CATALOGO, "casa con pileta hasta 200 mil");
  assert.equal(r.exactos, false);
  assert.ok(r.resultados.length > 0);
  assert.ok(r.resultados.every((p) => p.type === "Casa"), "no mezcla lotes ni deptos");
});

test("una frase que no se parece a nada da vacío", () => {
  const r = buscarPropiedades(CATALOGO, "zzzz-no-existe-esta-propiedad-zzzz");
  assert.equal(r.resultados.length, 0);
});

test("sin texto devuelve todo tal cual", () => {
  const r = buscarPropiedades(CATALOGO, "   ");
  assert.equal(r.resultados.length, CATALOGO.length);
});

test("la interpretación arma etiquetas que se pueden quitar", () => {
  const i = interpretarBusqueda("Casa 2 dormitorios hasta 200 mil con pileta");
  assert.deepEqual(i.etiquetas.map((e) => e.clave), ["tipo", "dormitorios", "precio", "palabra:pileta"]);
  assert.equal(quitarEtiqueta("Casa 2 dormitorios hasta 200 mil con pileta", "precio"), "casa 2 dormitorios con pileta");
  assert.equal(quitarEtiqueta("casa con pileta", "palabra:pileta"), "casa con");
});

// 02/12/2026: «departamento en el centro» traía dos PH de San Fernando.
// Uno decía «a pocos minutos del centro»; el otro tenía «dentro», que la
// tolerancia a una letra leía como «centro».
test("«en el centro» no trae lo que está «cerca del centro» ni lo que dice «dentro»", () => {
  const cat = [
    ...CATALOGO,
    { id: 6, title: "Hermoso departamento de 3 ambientes", type: "PH", modalidad: "venta", operation: "venta", price: 157000, bedrooms: 2, location: "Santafe 701, Barrio San Fernando", description: "Ubicación privilegiada a pocos minutos del centro de San Martín de los Andes.", features: [] },
    { id: 7, title: "Oportunidad departamento de 3 habitaciones", type: "PH", modalidad: "venta", operation: "venta", price: 165000, bedrooms: 3, location: "Santafe 701", description: "Lavadero dentro de la unidad.", features: [] },
    { id: 8, title: "Departamento a estrenar en el centro", type: "Departamento", modalidad: "venta", operation: "venta", price: 155000, bedrooms: 2, location: "Rudecindo Roca 560", description: "", features: ["Centro"] },
  ];
  const r = buscarPropiedades(cat, "un departamento en el centro");
  assert.equal(r.exactos, true);
  assert.deepEqual(ids(r).sort(), [2, 5, 8]);
});

test("un error de tipeo en la ubicación se sigue tolerando", () => {
  assert.ok(ids(buscarPropiedades(CATALOGO, "depto centrco")).includes(2));
});

// 02/12/2026: «hola» en la barra llevaba al catálogo. Ahora va al catálogo
// solo lo que recorta el catálogo y no es pregunta; el resto lo contesta Lucía.
test("qué va al catálogo y qué contesta Lucía", async () => {
  const { esBusquedaDeCatalogo } = await import("../lib/buscarPropiedades.mjs");
  const { pareceConsulta } = await import("../lib/luciaAdvisor.mjs");
  const catalogo = ["casa con pileta", "departamento en el centro", "2 dormitorios hasta 200 mil", "alquiler", "busco casa hasta 200 mil??",
    "alquiler centro", "casa con vista al lago", "depto 2 dormitorios con cochera", "quiero alquilar"];
  const lucia = ["hola", "buenas tardes", "como esta el clima", "¿conviene comprar ahora?", "qué barrio es más tranquilo", "quiero invertir", "hay casas con pileta?",
    "ayudame a buscar casa", "necesito ayuda para encontrar un depto", "dame opciones de casas", "busco casa para mi familia", "me podes recomendar una casa"];
  for (const f of catalogo) assert.equal(esBusquedaDeCatalogo(f, { pareceConsulta }), true, f);
  for (const f of lucia) assert.equal(esBusquedaDeCatalogo(f, { pareceConsulta }), false, f);
});
