"use client";

// Panel de la ficha de una propiedad para mandar el aviso por correo a mano:
// quienes tienen favoritos en el barrio + la lista de suscriptores.
// Primero cuenta, después prueba a una sola dirección, y recién ahí manda.

import { useActionState, useState } from "react";
import { avisoPorCorreo } from "./property-actions";
import { CONTACT_EMAIL } from "@/config";

function Boton({ modo, children, pending, primario = false }) {
  return (
    <button
      type="submit"
      name="modo"
      value={modo}
      disabled={pending}
      className={
        primario
          ? "rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          : "rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-50"
      }
    >
      {children}
    </button>
  );
}

export default function AvisoPorCorreo({ property }) {
  const [state, formAction, pending] = useActionState(avisoPorCorreo, undefined);
  const [confirmo, setConfirmo] = useState(false);

  const total = state && !state.error ? (state.favoritos ?? 0) + (state.suscriptores ?? 0) : null;
  const noDisponible = property.vendida || property.alquilada || property.reservada;

  return (
    <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5">
      <h2 className="text-base font-semibold text-gray-900">Avisar por correo</h2>
      <p className="mt-1 text-sm leading-relaxed text-gray-600">
        Le escribe a quienes guardaron favoritos en este barrio y a los suscriptores
        interesados en {property.operation === "alquiler" ? "alquilar" : "comprar o invertir"} (más
        los que no indicaron interés). No avisa a nadie dos veces dentro del mismo envío,
        pero no recuerda envíos anteriores: si apretás &quot;Mandar&quot; dos veces, les llega dos veces.
      </p>

      {noDisponible ? (
        <p className="mt-4 text-sm text-gray-500">
          Está marcada como vendida, alquilada o reservada: no se puede avisar.
        </p>
      ) : (
        <form action={formAction} className="mt-4 space-y-4">
          <input type="hidden" name="id" value={property.id} />

          <div className="flex flex-wrap items-end gap-3">
            <Boton modo="contar" pending={pending}>1. Ver a cuántos llega</Boton>
          </div>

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
            <Boton modo="prueba" pending={pending}>2. Mandarme una prueba</Boton>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
            <label className="flex items-center gap-2 text-sm text-gray-800">
              <input
                type="checkbox"
                name="confirmo"
                checked={confirmo}
                onChange={(e) => setConfirmo(e.target.checked)}
              />
              Revisé la prueba y quiero mandarlo a todos
            </label>
            <Boton modo="real" pending={pending || !confirmo} primario>
              3. Mandar a todos
            </Boton>
          </div>
        </form>
      )}

      {pending && <p className="mt-4 text-sm text-gray-500">Procesando…</p>}

      {state?.error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      {state && !state.error && !pending && (
        <div className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-800">
          <p>
            Barrio: <strong>{state.barrio || "sin barrio (solo suscriptores)"}</strong> ·
            {" "}{state.favoritos} por favoritos · {state.suscriptores} suscriptores ·
            {" "}<strong>{total} en total</strong>
          </p>
          {state.modo === "prueba" && (
            <p className="mt-1">
              {state.enviados > 0
                ? `Prueba enviada a ${state.emailPrueba}. Revisá que llegue y cómo se ve (y si cayó en spam).`
                : `La prueba NO salió (${state.fallidos} fallido). Mirá Vercel → Logs.`}
            </p>
          )}
          {state.modo === "real" && state.enCurso && (
            <p className="mt-1">
              Enviando a {total} personas. Tarda unos segundos por correo; el resultado
              final queda en Vercel → Logs, buscando &quot;[avisarPropiedad]&quot;.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
