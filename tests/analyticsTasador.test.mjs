import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { register } from "node:module";

register("./luciaKnowledge-loader.mjs", import.meta.url);
process.env.GA_PROPERTY_ID = "123";
process.env.GA_CLIENT_EMAIL = "test@example.com";
process.env.GA_PRIVATE_KEY = "test";

const { BetaAnalyticsDataClient } = await import("@google-analytics/data");
const { getAnalyticsOverview } = await import("../lib/analytics.js");

const fila = (evento, rango, veces, personas) => ({
  dimensionValues: [{ value: evento }, { value: rango }],
  metricValues: [{ value: String(veces) }, { value: String(personas) }],
});

function simularGA4(t, rows) {
  const pedidos = [];
  t.mock.method(BetaAnalyticsDataClient.prototype, "runReport", async (pedido) => {
    pedidos.push(pedido);
    if (!pedido.dimensionFilter?.filter?.inListFilter) return [{}];
    return [{
      dimensionHeaders: [{ name: "eventName" }, { name: "dateRange" }],
      metricHeaders: [{ name: "eventCount" }, { name: "totalUsers" }],
      rows,
    }];
  });
  return pedidos;
}

test("el panel separa personas y veces en el tasador, y suma el pedido a los contactos", async (t) => {
  simularGA4(t, [
    fila("tasacion_estimada", "date_range_0", 30, 20),
    fila("tasacion_estimada", "date_range_1", 12, 10),
    fila("tasacion_completada", "date_range_0", 5, 4),
    // Formulario anterior: suma a los pedidos, no al embudo del tasador.
    fila("tasacion_submit", "date_range_0", 1, 1),
    fila("tasacion_submit", "date_range_1", 3, 3),
  ]);
  const { tasadorFunnel, conversions } = await getAnalyticsOverview(28);
  assert.deepEqual(tasadorFunnel, [
    { event: "tasacion_estimada", people: 20, prevPeople: 10, changePct: 100, count: 30 },
    { event: "tasacion_completada", people: 4, prevPeople: 0, changePct: 100, count: 5 },
  ]);
  assert.deepEqual(conversions.find((c) => c.event === "tasacion_completada"), {
    event: "tasacion_completada", count: 6, prevCount: 3, changePct: 100,
  });
  // Ver un valor no es un contacto.
  assert.ok(!conversions.some((c) => c.event === "tasacion_estimada"));
});

test("sin datos, el tasador muestra ceros", async (t) => {
  simularGA4(t, []);
  const { tasadorFunnel } = await getAnalyticsOverview(7);
  assert.deepEqual(tasadorFunnel.map((e) => [e.people, e.count]), [[0, 0], [0, 0]]);
});

test("el panel pide a GA4 los mismos eventos que envía el tasador", async (t) => {
  const pedidos = simularGA4(t, []);
  await getAnalyticsOverview(7);
  const pedidosPorNombre = pedidos.find((p) => p.dimensionFilter?.filter?.inListFilter)
    .dimensionFilter.filter.inListFilter.values;
  const fuente = await readFile(new URL("../components/TasadorM2.jsx", import.meta.url), "utf8");
  const enviados = [...fuente.matchAll(/trackEvent\("([^"]+)"/g)].map((m) => m[1]);
  assert.equal(enviados.length, 2);
  for (const evento of enviados) assert.ok(pedidosPorNombre.includes(evento), evento);
});
