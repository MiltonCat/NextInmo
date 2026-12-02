// Lucía vive solo en las fichas (01/12/2026). Este flujo protege eso.
// Desde el 02/12/2026 el buscador de la barra también abre a Lucía, pero solo
// cuando alguien escribe (ver buscador-pregunta.spec.js): lo que se cuida acá
// es que no haya acceso propio de Lucía ni panel abierto sin que se lo pidan:
//   - la portada y el listado no la muestran (ni botón flotante ni banner);
//   - en la ficha, «Preguntale a Lucía» abre el chat con el título visible y
//     la pregunta viaja con el id de la propiedad (los datos los busca el
//     servidor, ver app/api/lucia/route.js);
//   - al pasar a otra ficha la charla anterior no se arrastra;
//   - al volver a la portada, Lucía desaparece aunque el chat estuviera abierto.
// /api/lucia está mockeado: ningún test llama al modelo real.

import { test, expect, capturarErroresJS } from "./base.js";

const TARJETA = 'a[href^="/propiedades/"]:not([href="/propiedades/"])';
const TIPOS = ["casas", "departamentos", "cabanas", "lotes", "monoambientes", "ph"];

// Dos fichas distintas del listado (las páginas por tipo no son fichas).
async function dosFichas(page) {
  await page.goto("/propiedades/");
  await expect(page.locator(TARJETA).first()).toBeVisible();
  const hrefs = await page.locator(TARJETA).evaluateAll((links) =>
    [...new Set(links.map((a) => a.getAttribute("href")))]
  );
  const fichas = hrefs.filter((href) => !TIPOS.some((tipo) => href.replace(/\/$/, "").endsWith(`/${tipo}`)));
  expect(fichas.length, "hacen falta al menos dos fichas en el catálogo").toBeGreaterThan(1);
  return fichas.slice(0, 2);
}

async function mockearLucia(page, pedidos) {
  await page.route("**/api/lucia/", async (route) => {
    const body = route.request().postDataJSON();
    pedidos.push(body);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        answer: `Respuesta sobre la propiedad ${body.propiedadId}.`,
        answerId: "123e4567-e89b-42d3-a456-426614174000",
        model: "prueba",
        sources: [],
      }),
    });
  });
}

for (const movil of [false, true]) {
  const nombre = movil ? "celular" : "escritorio";

  test(`portada y listado sin Lucía (${nombre})`, async ({ page }) => {
    if (movil) await page.setViewportSize({ width: 390, height: 844 });
    const errores = capturarErroresJS(page);

    await page.goto("/");
    await expect(page.getByRole("button", { name: /^Preguntale a Lucía/ })).toHaveCount(0);
    await expect(page.locator(".lucia-panel")).toHaveCount(0);
    if (movil) {
      await expect(page.getByText("Los alquileres son permanentes")).toBeVisible();
      await expect(page.getByPlaceholder("Empezá tu búsqueda")).toBeVisible();
    }

    await page.goto("/propiedades/");
    await expect(page.locator(TARJETA).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Preguntale a Lucía/ })).toHaveCount(0);

    expect(errores).toEqual([]);
  });

  test(`Lucía en la ficha: título, contexto, cambio de ficha y salida (${nombre})`, async ({ page }) => {
    if (movil) await page.setViewportSize({ width: 390, height: 844 });
    const errores = capturarErroresJS(page);
    const pedidos = [];
    await mockearLucia(page, pedidos);
    const [fichaA, fichaB] = await dosFichas(page);

    // Ficha A
    await page.goto(fichaA);
    const tituloA = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
    await page.getByRole("button", { name: /Preguntale a Lucía/ }).click();
    const panel = page.locator(".lucia-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByText(tituloA, { exact: false })).toBeVisible();

    await page.getByLabel("Mensaje para Lucía").fill("¿Tiene cochera?");
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect.poll(() => pedidos.length).toBe(1);
    expect(Number.isInteger(pedidos[0].propiedadId)).toBe(true);
    expect(pedidos[0].question).toBe("¿Tiene cochera?");
    const idA = pedidos[0].propiedadId;
    await expect(panel.getByText(`Respuesta sobre la propiedad ${idA}.`)).toBeVisible();

    // Ficha B por navegación interna (sin recargar), con el chat abierto: la
    // charla anterior no se arrastra.
    // dispatchEvent y no click(): en `npm run dev` el indicador de Next.js
    // (abajo a la izquierda) tapa la pestaña «Comprar» de la barra móvil y se
    // come el clic. En producción ese indicador no existe.
    await page.getByRole("link", { name: "Comprar", exact: true }).filter({ visible: true }).first().dispatchEvent("click");
    await expect(page.locator(".lucia-panel")).toHaveCount(0);
    await page.locator(`a[href="${fichaB}"]`).first().dispatchEvent("click");
    await expect(page).toHaveURL(new RegExp(`${fichaB.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    const tituloB = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
    await page.getByRole("button", { name: /Preguntale a Lucía/ }).click();
    await expect(panel.getByText(tituloB, { exact: false })).toBeVisible();
    await expect(panel.getByText(`Respuesta sobre la propiedad ${idA}.`)).toHaveCount(0);
    await page.getByLabel("Mensaje para Lucía").fill("¿Cuántos dormitorios tiene?");
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect.poll(() => pedidos.length).toBe(2);
    expect(pedidos[1].propiedadId).not.toBe(idA);

    // Vuelta a la portada por el logo, con el chat abierto: Lucía desaparece.
    await expect(panel).toBeVisible();
    await page.getByRole("link", { name: "Catalán Propiedades" }).filter({ visible: true }).first().dispatchEvent("click");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator(".lucia-panel")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Preguntale a Lucía/ })).toHaveCount(0);

    expect(errores).toEqual([]);
  });
}
