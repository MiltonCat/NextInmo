"use client";
import { useEffect, useRef } from "react";

// Registra una búsqueda del catálogo en /api/busqueda (01/12/2026). Ver
// scripts/setup-busquedas.mjs para qué se guarda.
//
// - Espera a que la persona deje de escribir o filtrar (ESPERA_MS): «c», «ca»,
//   «cas», «casa» es UNA búsqueda, no cuatro.
// - No repite la misma búsqueda dentro de la visita a esa página.
// - Las pruebas de Milton van marcadas como internas: el mismo navegador que
//   usa ?lucia=prueba o el «no contarme» de Analytics.
// - Fire-and-forget: si falla, la página ni se entera.
const ESPERA_MS = 1500;
const VISITA_KEY = "cp-visita-id";

function visitaId() {
  try {
    let id = sessionStorage.getItem(VISITA_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(VISITA_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function esInterno() {
  try {
    return localStorage.getItem("lucia-modo-prueba") === "1" || localStorage.getItem("cp-no-track") === "1";
  } catch {
    return false;
  }
}

// Una búsqueda sin texto ni filtros es mirar el listado: no se registra.
function tieneAlgo(b) {
  return Boolean(
    (b.texto && b.texto.trim()) || (b.tipo && b.tipo !== "Todos") ||
    b.precioMin != null || b.precioMax != null || b.dormitoriosMin != null ||
    b.metrosMin != null || b.piscina != null || b.cochera != null
  );
}

export function useRegistrarBusqueda(busqueda) {
  const enviadas = useRef(new Set());
  const clave = JSON.stringify(busqueda);

  useEffect(() => {
    const datos = JSON.parse(clave);
    if (!tieneAlgo(datos)) return undefined;
    const sinResultados = { ...datos, resultados: undefined };
    const firma = JSON.stringify(sinResultados);
    if (enviadas.current.has(firma)) return undefined;

    const timer = setTimeout(() => {
      enviadas.current.add(firma);
      fetch("/api/busqueda/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...datos,
          texto: datos.texto?.trim() || null,
          visitaId: visitaId(),
          interno: esInterno(),
          pagePath: window.location.pathname,
        }),
        keepalive: true,
      }).catch(() => {});
    }, ESPERA_MS);
    return () => clearTimeout(timer);
  }, [clave]);
}

// Cuenta solo lo que la persona podría alquilar o comprar hoy: una vendida o
// alquilada que aparece en el listado no es una respuesta a su búsqueda.
export function disponibles(lista) {
  return lista.filter((p) =>
    !p.vendida && !p.alquilada && !p.reservada && !p.noDisponible && p.status !== "no_disponible"
  ).length;
}
