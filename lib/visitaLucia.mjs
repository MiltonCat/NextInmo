// Turnos que Lucía ofrece para visitar una propiedad (02/12/2026).
//
// No es una agenda real: Milton no tiene un calendario conectado. Lucía
// ofrece días y franjas razonables, la persona elige y el pedido le llega a
// Milton (CRM + WhatsApp) para que lo CONFIRME. Por eso todo lo que se le
// muestra a la persona dice «pedido» y «te confirma», nunca «confirmada».
//
// Pura: sin red ni React. Pruebas en tests/visitaLucia.test.mjs.

export const HORARIOS_VISITA = ["10:00", "12:00", "16:00", "18:00"];

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// Los próximos `cantidad` días hábiles para visitar, desde mañana. Sin
// domingos, igual que el agendador de la ficha (VisitScheduler).
export function proximosDiasDeVisita(hoy = new Date(), cantidad = 5) {
  const dias = [];
  const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  while (dias.length < cantidad) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) continue;
    dias.push({
      clave: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      corto: `${DIAS[d.getDay()]} ${d.getDate()}`,
      largo: `${DIAS_LARGOS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`,
    });
  }
  return dias;
}

// ¿La persona está pidiendo ver una propiedad? «quiero verla», «puedo ir a
// visitarla», «agendar una visita», «cuándo la puedo conocer».
const RE_VISITA = /\b(visit\w*|agend\w*|conocerl[ao]s?|verl[ao]s?|coordinar (una )?(visita|cita)|l[ao]s? (puedo|podemos|podria|podriamos) (ver|conocer|visitar))\b/;

export function pideVisita(texto = "") {
  const t = String(texto).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return RE_VISITA.test(t);
}

// El mensaje de WhatsApp que le llega a Milton. Mismo formato que el
// agendador de la ficha, más el origen.
export function mensajeVisita({ propiedad, dia, horario, nombre, telefono }) {
  return [
    "Hola, quiero agendar una visita (pedido desde Lucía).",
    "",
    `Propiedad: ${propiedad?.title || "sin título"}`,
    propiedad?.location ? `Ubicación: ${propiedad.location}` : null,
    `Día: ${dia}`,
    `Horario: ${horario} hs`,
    "",
    `Nombre: ${nombre}`,
    `Teléfono: ${telefono}`,
  ].filter((linea) => linea !== null).join("\n");
}
