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

test("asesora sobre ahorros con inversión, mercado, tasación sin cargo y blog aunque falle el índice", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("Índice de prueba sin conexión"); };
  try {
    const result = await buildLuciaKnowledge("Tengo ahorros y quiero invertir, qué rentabilidad hay");
    const context = JSON.parse(result.context);
    for (const topic of ["inversion_publicada", "mercado", "tasacion_sin_cargo", "blog"]) {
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
