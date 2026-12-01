import test from "node:test";
import assert from "node:assert/strict";
import { normalizarBusqueda, limpiarTextoBusqueda } from "../lib/busquedas.mjs";

test("guarda una búsqueda con filtros y resultados", () => {
  const fila = normalizarBusqueda({
    origen: "catalogo", operacion: "venta", tipo: "Casa", texto: "  casa con jardín  ",
    precioMax: 300000, dormitoriosMin: 2, cochera: true, resultados: 0,
    visitaId: "123E4567-E89B-42D3-A456-426614174000", pagePath: "/propiedades/", interno: false,
  });
  assert.equal(fila.texto, "casa con jardín");
  assert.equal(fila.tipo, "Casa");
  assert.equal(fila.precio_max, 300000);
  assert.equal(fila.dormitorios_min, 2);
  assert.equal(fila.cochera, true);
  assert.equal(fila.piscina, null);
  assert.equal(fila.resultados, 0);
  assert.equal(fila.visita_id, "123e4567-e89b-42d3-a456-426614174000");
});

test("mirar el listado sin texto ni filtros no es una búsqueda", () => {
  assert.equal(normalizarBusqueda({ origen: "catalogo", operacion: "venta", tipo: "Todos", texto: "", resultados: 12 }), null);
});

test("descarta origen desconocido o resultados inválidos", () => {
  assert.equal(normalizarBusqueda({ origen: "otro", texto: "casa", resultados: 1 }), null);
  assert.equal(normalizarBusqueda({ origen: "catalogo", texto: "casa", resultados: -1 }), null);
  assert.equal(normalizarBusqueda({ origen: "catalogo", texto: "casa" }), null);
  assert.equal(normalizarBusqueda(null), null);
});

test("lo que no valida queda en null en vez de romper", () => {
  const fila = normalizarBusqueda({
    origen: "alquileres", operacion: "temporario", texto: "depto", precioMin: "abc",
    dormitoriosMin: 99, visitaId: "no-es-uuid", interno: "true", resultados: "3",
  });
  assert.equal(fila.operacion, null);
  assert.equal(fila.precio_min, null);
  assert.equal(fila.dormitorios_min, null);
  assert.equal(fila.visita_id, null);
  assert.equal(fila.interno, false, "solo true literal marca interno");
  assert.equal(fila.resultados, 3);
});

test("tapa mails y teléfonos pero deja los precios", () => {
  assert.equal(limpiarTextoBusqueda("depto hasta 1.300.000 llamame 2944 630649"), "depto hasta 1.300.000 llamame [número]");
  assert.equal(limpiarTextoBusqueda("ana@mail.com casa"), "[mail] casa");
  assert.equal(limpiarTextoBusqueda("x".repeat(500)).length, 200);
  assert.equal(limpiarTextoBusqueda("   "), null);
});
