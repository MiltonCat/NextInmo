// El buscador responde preguntas con Lucía (02/12/2026).
//   - Una PREGUNTA escrita en el buscador se responde debajo, sin ir al
//     catálogo y sin abrir el chat.
//   - Una BÚSQUEDA sigue yendo al catálogo filtrado.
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

  test(`el buscador responde una pregunta con Lucía (${nombre})`, async ({ page }) => {
    if (movil) await page.setViewportSize({ width: 390, height: 844 });
    const errores = capturarErroresJS(page);
    const pedidos = [];
    await mockearLucia(page, pedidos);

    await page.goto("/");
    const campo = movil ? page.getByPlaceholder("Empezá tu búsqueda") : page.getByLabel("Qué estás buscando").first();
    await campo.fill("¿conviene comprar ahora?");
    await campo.press("Enter");

    await expect(page.getByText("Respuesta de prueba del buscador.")).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    expect(pedidos.length).toBe(1);
    expect(pedidos[0].question).toBe("¿conviene comprar ahora?");
    expect(errores).toEqual([]);
  });

  test(`una búsqueda sigue yendo al catálogo (${nombre})`, async ({ page }) => {
    if (movil) await page.setViewportSize({ width: 390, height: 844 });
    const pedidos = [];
    await mockearLucia(page, pedidos);

    await page.goto("/");
    const campo = movil ? page.getByPlaceholder("Empezá tu búsqueda") : page.getByLabel("Qué estás buscando").first();
    await campo.fill("casa con pileta");
    await campo.press("Enter");

    await expect(page).toHaveURL(/\/propiedades\/\?search=casa%20con%20pileta/);
    expect(pedidos.length).toBe(0);
  });
}
