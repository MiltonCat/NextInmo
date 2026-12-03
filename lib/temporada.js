// Temporadas del año que cambian detalles de la marca (gorrito de Lucía,
// saludo de fiestas). Se decide con la fecha del navegador y en hora de
// Argentina, así nada queda "congelado" en el HTML de una página estática:
// quien la use tiene que leerla en un efecto, no en el render.

function fechaArgentina(ahora = new Date()) {
  // UTC-3 fijo: Argentina no tiene horario de verano.
  const d = new Date(ahora.getTime() - 3 * 60 * 60 * 1000);
  return { mes: d.getUTCMonth() + 1, dia: d.getUTCDate() };
}

// Del 1 de diciembre al 6 de enero (Reyes) inclusive.
export function esTemporadaNavidad(ahora = new Date()) {
  const { mes, dia } = fechaArgentina(ahora);
  return mes === 12 || (mes === 1 && dia <= 6);
}

// El saludo de fiestas arranca más tarde: del 15 de diciembre al 6 de enero.
export function esSaludoDeFiestas(ahora = new Date()) {
  const { mes, dia } = fechaArgentina(ahora);
  return (mes === 12 && dia >= 15) || (mes === 1 && dia <= 6);
}

// Temporada alta de turismo en San Martín: del 15 de diciembre al último día
// de febrero. Es cuando más gente que mira casas está físicamente en la ciudad.
export function esTemporadaDeVisitantes(ahora = new Date()) {
  const { mes, dia } = fechaArgentina(ahora);
  return (mes === 12 && dia >= 15) || mes === 1 || mes === 2;
}
