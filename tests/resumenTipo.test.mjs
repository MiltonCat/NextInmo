import test from "node:test";
import assert from "node:assert/strict";
import { resumenTipo, disponibleEnVenta, usd } from "../lib/resumenTipo.mjs";

const casa = (id, price, area, extra = {}) => ({ id, type: "Casa", price, area, ...extra });

test("cuenta solo lo disponible en venta: sin vendidas, reservadas, retiradas ni alquileres", () => {
  const props = [
    casa(1, 100000, 100),
    casa(2, 200000, 100, { vendida: true }),
    casa(3, 300000, 100, { reservada: true }),
    casa(4, 400000, 100, { noDisponible: true }),
    casa(5, 500000, 100, { status: "no_disponible" }),
    casa(6, 600000, 100, { modalidad: "alquiler_permanente" }),
    { id: 7, type: "Lote", price: 50000, area: 500 },
  ];
  const r = resumenTipo(props, ["Casa"]);
  assert.equal(r.cantidad, 1);
  assert.deepEqual(r.propiedades.map((p) => p.id), [1]);
});

test("rango y mediana de precio", () => {
  const r = resumenTipo([casa(1, 100000, 0), casa(2, 300000, 0), casa(3, 200000, 0), casa(4, 400000, 0)], ["Casa"]);
  assert.equal(r.precioMin, 100000);
  assert.equal(r.precioMax, 400000);
  assert.equal(r.precioMediana, 250000);
});

test("el valor del m² se publica solo con 3 o más propiedades con superficie", () => {
  const dos = resumenTipo([casa(1, 100000, 100), casa(2, 200000, 100), casa(3, 300000, 0)], ["Casa"]);
  assert.equal(dos.m2Mediana, null);
  const tres = resumenTipo([casa(1, 100000, 100), casa(2, 200000, 100), casa(3, 300000, 100)], ["Casa"]);
  assert.equal(tres.m2Mediana, 2000);
});

test("sin propiedades no inventa números", () => {
  const r = resumenTipo([], ["Casa"]);
  assert.equal(r.cantidad, 0);
  assert.equal(r.precioMin, null);
  assert.equal(r.precioMediana, null);
  assert.equal(r.m2Mediana, null);
});

test("disponibleEnVenta y formato de precio", () => {
  assert.equal(disponibleEnVenta(casa(1, 1, 1)), true);
  assert.equal(disponibleEnVenta(casa(1, 1, 1, { alquilada: true })), false);
  assert.match(usd(120000), /^USD 120.000$/);
});
