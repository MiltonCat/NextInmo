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
    rec.onresult = (e) => {
      let parcial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t; else parcial += t;
      }
      cbRef.current.onParcial?.((final + parcial).trim());
    };
    rec.onerror = () => setEscuchando(false);
    rec.onend = () => {
      setEscuchando(false);
      const frase = final.trim();
      if (frase) cbRef.current.onFinal?.(frase);
    };
    recRef.current = rec;
    setEscuchando(true);
    try { rec.start(); } catch { setEscuchando(false); }
  };

  const parar = () => { try { recRef.current?.stop(); } catch {} };

  return { disponible, escuchando, empezar, parar };
}
