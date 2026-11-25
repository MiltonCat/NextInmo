import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./luciaKnowledge-loader.mjs", import.meta.url);
process.env.GA_PROPERTY_ID = "123";
process.env.GA_CLIENT_EMAIL = "test@example.com";
process.env.GA_PRIVATE_KEY = "test";

const { BetaAnalyticsDataClient } = await import("@google-analytics/data");
const { getAnalyticsOverview } = await import("../lib/analytics.js");

test("la lectura del panel no superpone consultas a GA4", async (t) => {
  let activas = 0;
  let maxActivas = 0;
  let llamadas = 0;
  t.mock.method(BetaAnalyticsDataClient.prototype, "runReport", async () => {
    llamadas += 1;
    activas += 1;
    maxActivas = Math.max(maxActivas, activas);
    await new Promise((resolve) => setTimeout(resolve, 1));
    activas -= 1;
    return [{}];
  });

  const overview = await getAnalyticsOverview(7);
  assert.equal(llamadas, 7);
  assert.equal(maxActivas, 1);
  assert.equal(overview.rangeDays, 7);
});
