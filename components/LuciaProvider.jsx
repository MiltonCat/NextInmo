"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

const LuciaContext = createContext(null);

export default function LuciaProvider({ children }) {
  const nextId = useRef(0);
  const [command, setCommand] = useState(null);
  // La ficha que la persona está mirando (01/12/2026). Lucía solo existe
  // mientras hay una: la registra <PreguntaleALucia> al montarse dentro de
  // PropertyDetailClient y la borra al desmontarse. Lleva solo id y título:
  // los datos de la propiedad los busca el servidor por id, no el navegador.
  const [ficha, setFicha] = useState(null);
  // Si el chat está abierto (02/12/2026). Lo usa el buscador de la barra: con
  // Lucía abierta, la charla sigue en la caja del chat y la barra se bloquea.
  const [luciaAbierta, setLuciaAbierta] = useState(false);
  const registrarFicha = useCallback((datos) => {
    setFicha((actual) => (actual?.id === datos?.id ? actual : datos));
  }, []);
  const soltarFicha = useCallback((id) => {
    setFicha((actual) => (actual?.id === id ? null : actual));
  }, []);

  // `tasacion` es el resultado que la persona acaba de recibir en el tasador. No
  // viaja dentro de la pregunta porque no es texto: es el dato con el que el
  // servidor arma el contexto, y el servidor lo revalida entero igual.
  const openLucia = ({ question = "", autoSubmit = false, source = "internal", tasacion = null } = {}) => {
    nextId.current += 1;
    setCommand({
      id: nextId.current,
      question: String(question).trim().slice(0, 300),
      autoSubmit,
      source,
      tasacion,
    });
  };

  return <LuciaContext.Provider value={{ command, openLucia, ficha, registrarFicha, soltarFicha, luciaAbierta, setLuciaAbierta }}>{children}</LuciaContext.Provider>;
}

export function useLucia() {
  const value = useContext(LuciaContext);
  if (!value) throw new Error("useLucia debe usarse dentro de LuciaProvider");
  return value;
}
