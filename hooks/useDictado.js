"use client";
import { useEffect, useRef, useState } from "react";

// Dictado por voz para el buscador y el chat de Lucía (02/12/2026).
//
// Dos caminos:
// - "navegador": el reconocimiento que trae el navegador (Web Speech API).
//   Chrome en Android y en la compu. Muestra el texto mientras se habla.
// - "grabacion": en iPhone (Safari exige Siri activado y Chrome de iPhone no
//   tiene reconocimiento) y en navegadores sin Web Speech. Graba la frase,
//   corta sola cuando la persona se calla y la manda a /api/lucia-dictado,
//   que devuelve el texto. El audio no se guarda.
//
// onParcial recibe el texto mientras la persona habla (solo en "navegador") y
// onFinal la frase entera cuando termina, que es cuando se le manda a Lucía.

const MAX_GRABACION_MS = 12_000;   // una búsqueda no dura más que esto
const SILENCIO_PARA_CORTAR_MS = 1_400;
const ESPERA_SIN_VOZ_MS = 6_000;   // si no habló nada, corta y avisa
const UMBRAL_VOZ = 0.02;           // RMS a partir del cual se considera que habla

function esIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function elegirModo() {
  if (typeof window === "undefined") return null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const puedeGrabar = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  if (SR && !esIOS()) return "navegador";
  if (puedeGrabar) return "grabacion";
  return SR ? "navegador" : null;
}

function tipoDeAudio() {
  for (const tipo of ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"]) {
    if (window.MediaRecorder?.isTypeSupported?.(tipo)) return tipo;
  }
  return "";
}

export function useDictado({ onParcial, onFinal } = {}) {
  const [modo, setModo] = useState(null);
  const [escuchando, setEscuchando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  // Qué salió mal, en palabras para la persona. Antes un error dejaba el
  // botón quieto sin explicar nada («hablo y nada», Milton 02/12/2026).
  const [aviso, setAviso] = useState("");
  const recRef = useRef(null);
  const grabRef = useRef(null);
  const cbRef = useRef({ onParcial, onFinal });
  useEffect(() => { cbRef.current = { onParcial, onFinal }; });

  useEffect(() => {
    setModo(elegirModo());
    return () => {
      try { recRef.current?.abort(); } catch {}
      grabRef.current?.cancelar?.();
    };
  }, []);

  const empezarNavegador = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = "es-AR";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let final = "";
    let ultimoParcial = "";
    let fallo = false;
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

  const empezarGrabacion = async () => {
    // El AudioContext se crea dentro del toque: en iPhone, creado después de
    // un await queda suspendido y no mide nada.
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = Ctx ? new Ctx() : null;
    setEscuchando(true);
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      setEscuchando(false);
      try { ctx?.close(); } catch {}
      setAviso(
        e?.name === "NotAllowedError"
          ? "Permití el micrófono para este sitio (en iPhone: Ajustes › Safari › Micrófono)."
          : "No encuentro un micrófono en este dispositivo."
      );
      return;
    }

    const tipo = tipoDeAudio();
    const grabador = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
    const partes = [];
    let cancelado = false;
    let habloAlgo = false;
    let ultimoSonido = Date.now();
    const inicio = Date.now();
    let reloj = null;

    const soltar = () => {
      clearInterval(reloj);
      stream.getTracks().forEach((t) => t.stop());
      try { ctx?.close(); } catch {}
    };
    const cortar = () => { if (grabador.state === "recording") grabador.stop(); };

    // Corte automático por silencio, para que alcance con hablar.
    if (ctx) {
      try {
        const analizador = ctx.createAnalyser();
        analizador.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analizador);
        const muestras = new Float32Array(analizador.fftSize);
        reloj = setInterval(() => {
          analizador.getFloatTimeDomainData(muestras);
          let suma = 0;
          for (const m of muestras) suma += m * m;
          const ahora = Date.now();
          if (Math.sqrt(suma / muestras.length) > UMBRAL_VOZ) { habloAlgo = true; ultimoSonido = ahora; }
          if (habloAlgo && ahora - ultimoSonido > SILENCIO_PARA_CORTAR_MS) cortar();
          else if (!habloAlgo && ahora - inicio > ESPERA_SIN_VOZ_MS) cortar();
          else if (ahora - inicio > MAX_GRABACION_MS) cortar();
        }, 120);
      } catch {
        reloj = setTimeout(cortar, MAX_GRABACION_MS);
      }
    } else {
      reloj = setTimeout(cortar, MAX_GRABACION_MS);
    }

    grabador.ondataavailable = (e) => { if (e.data?.size) partes.push(e.data); };
    grabador.onstop = async () => {
      soltar();
      setEscuchando(false);
      grabRef.current = null;
      if (cancelado) return;
      const audio = new Blob(partes, { type: grabador.mimeType || tipo || "audio/mp4" });
      if (!audio.size || (ctx && !habloAlgo)) {
        setAviso("No te escuché. Tocá el micrófono y hablá de nuevo.");
        return;
      }
      setProcesando(true);
      try {
        const form = new FormData();
        form.append("audio", audio, "dictado");
        const res = await fetch("/api/lucia-dictado/", { method: "POST", body: form });
        const datos = await res.json().catch(() => ({}));
        const texto = String(datos?.texto || "").trim();
        if (res.ok && texto) cbRef.current.onFinal?.(texto);
        else setAviso(res.status === 429 ? "Muchos dictados seguidos. Esperá un momento o escribí." : "No te entendí. Probá de nuevo o escribí.");
      } catch {
        setAviso("No pude enviar el audio. Revisá la conexión o escribí.");
      } finally {
        setProcesando(false);
      }
    };

    grabRef.current = {
      parar: cortar,
      cancelar: () => { cancelado = true; cortar(); soltar(); },
    };
    grabador.start();
  };

  const empezar = () => {
    if (!modo || escuchando || procesando) return;
    setAviso("");
    if (modo === "navegador") empezarNavegador();
    else empezarGrabacion();
  };

  const parar = () => {
    if (modo === "navegador") { try { recRef.current?.stop(); } catch {} }
    else grabRef.current?.parar?.();
  };

  return {
    disponible: Boolean(modo),
    modo,
    escuchando,
    procesando,
    empezar,
    parar,
    aviso,
    limpiarAviso: () => setAviso(""),
  };
}
