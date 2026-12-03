"use client";

// Escribirle un correo a los suscriptores desde el panel: elegir grupos,
// escribir asunto y mensaje, mandarse una prueba y recién ahí mandar a todos.

import { useActionState, useState } from "react";
import { escribirASuscriptores } from "./actions";
import { CONTACT_EMAIL } from "@/config";

const GRUPOS = [
  { valor: "comprar", etiqueta: "Comprar" },
  { valor: "alquilar", etiqueta: "Alquilar" },
  { valor: "invertir", etiqueta: "Invertir" },
  { valor: "mirar", etiqueta: "Solo mirando" },
  { valor: "sin", etiqueta: "Sin interés indicado" },
];

function grupoDe(s) {
  return GRUPOS.some((g) => g.valor === s.interes) ? s.interes : "sin";
}

export default function EscribirCorreo({ subscribers }) {
  const [state, formAction, pending] = useActionState(escribirASuscriptores, undefined);
  const [abierto, setAbierto] = useState(false);
  const [elegidos, setElegidos] = useState(() => new Set(GRUPOS.map((g) => g.valor)));
  const [confirmo, setConfirmo] = useState(false);

  const activos = subscribers.filter((s) => !s.estado || s.estado === "activo");
  const porGrupo = Object.fromEntries(GRUPOS.map((g) => [g.valor, 0]));
  for (const s of activos) porGrupo[grupoDe(s)]++;
  const estimado = GRUPOS.reduce((n, g) => n + (elegidos.has(g.valor) ? porGrupo[g.valor] : 0), 0);

  function alternar(valor) {
    setElegidos((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(valor)) nuevo.delete(valor);
      else nuevo.add(valor);
      return nuevo;
    });
    setConfirmo(false);
  }

  if (!abierto) {
    return (
      <div className="mb-6">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
        >
          Escribirles un correo
        </button>
      </div>
    );
  }

  return (
    <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-base font-semibold text-gray-900">Escribirles un correo</h2>
        <button type="button" onClick={() => setAbierto(false)} className="text-sm text-gray-500 hover:text-gray-900">
          Cerrar
        </button>
      </div>
      <p className="mt-1 text-sm text-gray-600">
        Sale uno por persona (nadie ve los correos de los demás), con el saludo, tu firma y la
        opción de darse de baja. Las respuestas te llegan a {CONTACT_EMAIL}.
      </p>

      <form action={formAction} className="mt-4 space-y-4">
        <fieldset>
          <legend className="text-sm font-medium text-gray-800">A quiénes</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {GRUPOS.map((g) => (
              <label key={g.valor} className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-800">
                <input
                  type="checkbox"
                  name="interes"
                  value={g.valor}
                  checked={elegidos.has(g.valor)}
                  onChange={() => alternar(g.valor)}
                />
                {g.etiqueta} <span className="text-gray-400">({porGrupo[g.valor]})</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-gray-600">
            Le llega a <strong>{estimado}</strong> {estimado === 1 ? "persona" : "personas"}.
          </p>
        </fieldset>

        <label className="block text-sm font-medium text-gray-800">
          Asunto
          <input
            name="asunto"
            required
            maxLength={150}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal"
          />
        </label>

        <label className="block text-sm font-medium text-gray-800">
          Mensaje
          <textarea
            name="mensaje"
            required
            rows={9}
            placeholder={"Escribí como en un correo normal. Dejá una línea en blanco entre párrafos.\nLos enlaces (https://...) quedan clickeables. El saludo \"Hola, <nombre>\" y tu firma se agregan solos."}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal leading-relaxed"
          />
        </label>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col text-sm text-gray-700">
            Correo para la prueba
            <input
              type="email"
              name="emailPrueba"
              defaultValue={CONTACT_EMAIL}
              className="mt-1 min-w-64 rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            name="modo"
            value="prueba"
            disabled={pending}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-50"
          >
            Mandarme una prueba
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
          <label className="flex items-center gap-2 text-sm text-gray-800">
            <input type="checkbox" name="confirmo" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />
            Revisé la prueba y quiero mandarlo a {estimado} {estimado === 1 ? "persona" : "personas"}
          </label>
          <button
            type="submit"
            name="modo"
            value="real"
            disabled={pending || !confirmo || estimado === 0}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            Mandar a todos
          </button>
        </div>
      </form>

      {pending && <p className="mt-4 text-sm text-gray-500">Procesando…</p>}
      {state?.error && !pending && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      {state && !state.error && !pending && state.modo === "prueba" && (
        <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-800">
          {state.enviados > 0
            ? `Prueba enviada a ${state.emailPrueba}. Revisá que haya llegado y cómo se ve (fijate también en spam).`
            : `La prueba NO salió${state.error ? `: ${state.error}` : ""}. Mirá Vercel → Logs, buscando "[emailSuscriptores]".`}
        </p>
      )}
      {state && !state.error && !pending && state.modo === "real" && state.enCurso && (
        <p className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          Enviando a {state.total} personas. Van a ir apareciendo en los Enviados de la casilla que manda
          los correos del sitio. No lo vuelvas a apretar: les llegaría dos veces.
        </p>
      )}
    </section>
  );
}
