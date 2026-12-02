// El buscador es Lucía (02/12/2026).
//   - Lo que se escribe en el buscador abre el chat de Lucía —el mismo de las
//     fichas— y la frase llega como primera pregunta.
//   - Antes de escribir, la portada sigue sin Lucía (ver lucia.spec.js).
// /api/lucia está mockeado: ningún test llama al modelo real.

import { test, expect, capturarErroresJS } from "./base.js";

async function mockearLucia(page, pedidos) {
  await page.route("**/api/lucia/", async (route) => {
    pedidos.push(route.request().postDataJSON());
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, answer: "Respuesta de prueba del buscador.", answerId: "123e4567-e89b-42d3-a456-426614174000", model: "prueba", sources: [] }),
    });
  });
}

for (const movil of [false, true]) {
  const nombre = movil ? "celular" : "escritorio";

  test(`el buscador abre a Lucía con la pregunta (${nombre})`, async ({ page }) => {
    if (movil) await page.setViewportSize({ width: 390, height: 844 });
    const errores = capturarErroresJS(page);
    const pedidos = [];
    await mockearLucia(page, pedidos);

    await page.goto("/");
    await expect(page.locator(".lucia-panel, .lucia-panel-buscador")).toHaveCount(0);
    const campo = movil ? page.getByPlaceholder("Empezá tu búsqueda") : page.getByLabel("Qué estás buscando").first();
    await campo.fill("¿conviene comprar ahora?");
    await campo.press("Enter");

    await expect(page.locator(".lucia-panel, .lucia-panel-buscador")).toBeVisible();
    await expect(page.locator(".lucia-panel, .lucia-panel-buscador").getByText("Respuesta de prueba del buscador.")).toBeVisible();
    expect(pedidos.some((p) => p.question === "¿conviene comprar ahora?")).toBe(true);
    expect(errores).toEqual([]);
  });
}
