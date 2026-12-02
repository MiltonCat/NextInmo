"use client";
import { useEffect, useRef, useState } from "react";

// Dictado por voz para el buscador de Lucía (02/12/2026). Usa el
// reconocimiento de voz que trae el navegador (Web Speech API): Chrome en
// Android y en la compu, Safari en iPhone. No manda audio a ningún servidor
// nuestro. Donde no existe, `disponible` es false y el micrófono no se dibuja.
//
// onParcial recibe el texto mientras la persona habla (para verlo en la barra)
// y onFinal la frase entera cuando termina, que es cuando se le manda a Lucía.
export function useDictado({ onParcial, onFinal } = {}) {
  const [disponible, setDisponible] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  // Qué salió mal, en palabras para la persona. Antes un error dejaba el
  // botón quieto sin explicar nada («hablo y nada», Milton 02/12/2026).
  const [aviso, setAviso] = useState("");
  const recRef = useRef(null);
  const cbRef = useRef({ onParcial, onFinal });
  useEffect(() => { cbRef.current = { onParcial, onFinal }; });

  useEffect(() => {
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    setDisponible(Boolean(SR));
    return () => { try { recRef.current?.abort(); } catch {} };
  }, []);

  const empezar = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || escuchando) return;
    const rec = new SR();
    rec.lang = "es-AR";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let final = "";
    let ultimoParcial = "";
    let fallo = false;
    setAviso("");
    rec.onresult = (e) => {
      let parcial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t; else parcial += t;
      }
      ultimoParcial = (final + parcial).trim();
      cbRef.current.onParcial?.(ultimoParcial);
    };
    rec.onerror = (e) => {
      fallo = true;
      setEscuchando(false);
      const motivo = e?.error;
      setAviso(
        motivo === "not-allowed" || motivo === "service-not-allowed"
          ? "Permití el micrófono en el navegador (el candado de la barra de direcciones)."
          : motivo === "no-speech"
            ? "No te escuché. Tocá el micrófono y hablá de nuevo."
            : motivo === "audio-capture"
              ? "No encuentro un micrófono en este dispositivo."
              : motivo === "network"
                ? "Este navegador no tiene el dictado disponible. Probá en Chrome o Safari."
                : "No pude escucharte. Probá de nuevo o escribí."
      );
    };
    rec.onend = () => {
      setEscuchando(false);
      // Algunos navegadores cortan sin marcar la frase como final: se usa lo
      // último que se entendió.
      const frase = (final.trim() || ultimoParcial).trim();
      if (frase) cbRef.current.onFinal?.(frase);
      else if (!fallo) setAviso("No te escuché. Tocá el micrófono y hablá de nuevo.");
    };
    recRef.current = rec;
    setEscuchando(true);
    try { rec.start(); } catch { setEscuchando(false); }
  };

  const parar = () => { try { recRef.current?.stop(); } catch {} };

  return { disponible, escuchando, empezar, parar, aviso, limpiarAviso: () => setAviso("") };
}
