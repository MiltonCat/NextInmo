import test from "node:test";
import assert from "node:assert/strict";
import { proximosDiasDeVisita, pideVisita, mensajeVisita } from "../lib/visitaLucia.mjs";

test("los días de visita arrancan mañana y saltean domingos", () => {
  // Sábado 5 de diciembre de 2026: el día siguiente es domingo y se saltea.
  const dias = proximosDiasDeVisita(new Date(2026, 11, 5), 3);
  assert.deepEqual(dias.map((d) => d.clave), ["2026-12-07", "2026-12-08", "2026-12-09"]);
  assert.equal(dias[0].corto, "lun 7");
  assert.equal(dias[0].largo, "lunes 7 de diciembre");
});

test("reconoce pedidos de visita y no confunde preguntas comunes", () => {
  for (const f of ["quiero verla", "¿puedo ir a verla el sábado?", "agendar una visita", "cuándo la puedo conocer", "me gustaría visitarla"]) {
    assert.equal(pideVisita(f), true, f);
  }
  for (const f of ["¿tiene cochera?", "busco casa con pileta", "cuánto sale", "qué barrio me conviene"]) {
    assert.equal(pideVisita(f), false, f);
  }
});

test("el mensaje a Milton lleva propiedad, día, horario y contacto", () => {
  const m = mensajeVisita({ propiedad: { title: "Casa en Vega Maipú", location: "Pablo Neruda" }, dia: "lunes 7 de diciembre", horario: "10:00", nombre: "Ana", telefono: "2944 123456" });
  assert.match(m, /Casa en Vega Maipú/);
  assert.match(m, /lunes 7 de diciembre/);
  assert.match(m, /10:00 hs/);
  assert.match(m, /Ana/);
});
