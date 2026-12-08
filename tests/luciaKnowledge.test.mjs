import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
register("./luciaKnowledge-loader.mjs", import.meta.url);

// Valores ficticios: ninguna prueba sale a la red ni escribe en la base.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://prueba.invalid";
process.env.SUPABASE_SECRET_KEY = "prueba";
process.env.OPENAI_API_KEY = "prueba";
const { buildLuciaKnowledge } = await import("../lib/luciaKnowledge.js");

test("la interpretación conserva tasación, objetivo y fecha sin confundir medianas con comparables", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("Sin red en prueba"); });
  const tasacion = { tipo: "Casa", barrio: "Centro", objetivo: "Quiero vender", plazo: "En los próximos 3 meses", valorEstimadoUSD: 300000, rangoUSD: { min: 250000, max: 350000 } };
  const result = await buildLuciaKnowledge("Ayudame a interpretar mi tasación", [], { tasacion });
  const bloque = JSON.parse(result.context).snippets.find((s) => s.topic === "tasacion_del_visitante");
  assert.deepEqual(bloque.datos, tasacion);
  assert.match(bloque.fechaDelContextoDeMercado, /^\d{4}-\d{2}-\d{2}/);
  assert.match(bloque.alcance, /no comparables individuales/);
});

test("asesora sobre ahorros con inversión, mercado, venta y blog aunque falle el índice", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("Índice de prueba sin conexión"); };
  try {
    const result = await buildLuciaKnowledge("Tengo ahorros y quiero invertir, qué rentabilidad hay");
    const context = JSON.parse(result.context);
    for (const topic of ["inversion_publicada", "mercado", "tasacion_fuera_del_sitio", "blog"]) {
      assert.ok(context.snippets.some((item) => item.topic === topic), topic);
    }
    // 01/12/2026: /inversiones, /tasacion y /precio-m2 salieron del sitio.
    assert.ok(result.sources.some((item) => item.href === "/vender/"), "/vender/");
    for (const href of ["/inversiones/", "/tasacion/", "/precio-m2/"]) assert.ok(!result.sources.some((item) => item.href === href), href);
    assert.ok(result.sources.some((item) => item.href.startsWith("/blog/")));
    assert.ok(result.context.length <= 14000);
    const inversion = context.snippets.find((item) => item.topic === "inversion_publicada");
    const { ESCENARIOS, RENTALS } = await import("../lib/inversionesDatos.js");
    assert.deepEqual(inversion.simulador.escenarios, ESCENARIOS);
    assert.deepEqual(inversion.simulador.segmentos, RENTALS);
  } finally { globalThis.fetch = original; }
});

test("conserva los fragmentos y sus referencias al pedir el origen de un dato", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(JSON.stringify(String(url).includes("embeddings")
    ? { data: [{ embedding: [1, 0] }] }
    : [{ titulo: "Score de inversión", url: "/blog/score-de-inversion-san-martin-de-los-andes/", seccion: "pagina", fragmento: "Las estimaciones dependen de la estrategia y la gestión.", similitud: 0.9 }]), { status: 200 });
  try {
    const result = await buildLuciaKnowledge("¿De dónde sale ese dato?", [{ role: "user", content: "Qué rentabilidad tiene invertir" }]);
    assert.match(result.context, /Las estimaciones dependen/);
    assert.ok(JSON.parse(result.context).snippets.some((item) => item.topic === "inversion_publicada"));
    assert.ok(result.sources.some((item) => item.href === "/blog/score-de-inversion-san-martin-de-los-andes/"));
  } finally { globalThis.fetch = original; }
});

test("no cita páginas de secciones retiradas aunque sigan en el índice", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(JSON.stringify(String(url).includes("embeddings")
    ? { data: [{ embedding: [1, 0] }] }
    : [{ titulo: "Barrio Centro", url: "/barrios/centro/", seccion: "pagina", fragmento: "Texto de una ficha de barrio retirada.", similitud: 0.9 }]), { status: 200 });
  try {
    const result = await buildLuciaKnowledge("¿Cómo es vivir en el centro?");
    assert.doesNotMatch(result.context, /ficha de barrio retirada/);
    assert.ok(!result.sources.some((item) => String(item.href).startsWith("/barrios")));
  } finally { globalThis.fetch = original; }
});

// ── Ficha en pantalla (01/12/2026) ─────────────────────────────────────────
const { fichaEnPantalla } = await import("../lib/luciaKnowledge.js");

const CASA = {
  id: 42,
  title: "Casa con jardín en Vega Maipú",
  type: "Casa",
  operation: "venta",
  modalidad: "venta",
  price: 250000,
  bedrooms: 3,
  bathrooms: 2,
  area: 140,
  location: "Vega Maipú",
  features: ["Jardín", "Cochera para 2 autos", "Calefacción a gas"],
  description: "Casa luminosa a cinco cuadras del centro.",
  owner_phone: "no debería viajar",
};

test("la ficha lleva solo lo publicado y omite lo que no está informado", () => {
  const ficha = fichaEnPantalla({ ...CASA, bathrooms: null, area: 0 });
  assert.equal(ficha.titulo, CASA.title);
  assert.equal(ficha.dormitorios, 3);
  assert.equal(ficha.estado, "disponible");
  assert.deepEqual(ficha.caracteristicas, CASA.features);
  assert.ok(!("banos" in ficha), "un dato null no viaja como null");
  assert.ok(!("superficieM2" in ficha), "un 0 no viaja como dato");
  assert.ok(!JSON.stringify(ficha).includes("no debería viajar"), "campos internos de la base no viajan");
});

test("desde una ficha, Lucía recibe la propiedad con la regla de «no figura» y sin catálogo ajeno", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("Sin red en prueba"); });
  const result = await buildLuciaKnowledge("¿Tiene cochera la casa?", [], { propiedad: CASA });
  const snippets = JSON.parse(result.context).snippets;
  const bloque = snippets.find((s) => s.topic === "ficha_en_pantalla");
  assert.ok(bloque, "falta el bloque de la ficha");
  assert.equal(bloque.datos.id, 42);
  assert.ok(bloque.reglas.some((regla) => regla.includes("Ese dato no figura en la ficha")));
  assert.ok(!snippets.some((s) => s.topic === "catalogo_vivo"), "no tiene que traer otras propiedades");
});

test("sin ficha no hay bloque de ficha", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("Sin red en prueba"); });
  const result = await buildLuciaKnowledge("¿Qué gastos tiene comprar?", []);
  assert.ok(!JSON.parse(result.context).snippets.some((s) => s.topic === "ficha_en_pantalla"));
});

test("con el tasador integrado, Lucía lo ofrece en vez de decir que no se tasa", async () => {
  const antes = [process.env.NEXT_PUBLIC_M2_WIDGET_URL, process.env.NEXT_PUBLIC_M2_WIDGET_KEY];
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("Índice de prueba sin conexión"); };
  process.env.NEXT_PUBLIC_M2_WIDGET_URL = "https://motor.ejemplo/widget.js";
  process.env.NEXT_PUBLIC_M2_WIDGET_KEY = "pk_prueba";
  try {
    const context = JSON.parse((await buildLuciaKnowledge("Cuánto vale mi casa? quiero tasarla")).context);
    assert.ok(context.snippets.some((item) => item.topic === "tasacion_online"));
    assert.ok(!context.snippets.some((item) => item.topic === "tasacion_fuera_del_sitio"));
  } finally {
    globalThis.fetch = original;
    [process.env.NEXT_PUBLIC_M2_WIDGET_URL, process.env.NEXT_PUBLIC_M2_WIDGET_KEY] = antes;
    if (antes[0] === undefined) delete process.env.NEXT_PUBLIC_M2_WIDGET_URL;
    if (antes[1] === undefined) delete process.env.NEXT_PUBLIC_M2_WIDGET_KEY;
  }
});
