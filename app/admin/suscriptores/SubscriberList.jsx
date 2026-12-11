"use client";

import { useState } from "react";
import { removeSubscriber } from "./actions";

const INTERES_LABEL = {
  comprar: "Comprar",
  alquilar: "Alquilar",
  invertir: "Invertir",
  mirar: "Solo mirando",
};

// De dónde se anotó cada uno. Los tres últimos son los avisos del 10/12/2026
// (components/AvisameAlgoAsi.jsx).
const ORIGEN_LABEL = {
  web: "Formulario del home",
  tasador: "Tasador",
  "test-inversor": "Test inversor",
  chatbot: "Lucía",
  cuenta: "Cuenta",
  busqueda: "Búsqueda sin resultados",
  listado: "Final del listado",
  ficha: "Ficha de propiedad",
  barrio: "Página de barrio",
  baja: "Baja desde un aviso",
};

// Quien se anota de nuevo con el mismo correo actualiza su fila: la fecha de
// la columna pasa a ser la de la última alta y abajo queda la primera.
function volvioAAnotarse(s) {
  if (!s.ultima_alta || !s.created_at) return false;
  return new Date(s.ultima_alta) - new Date(s.created_at) > 60 * 60 * 1000;
}

function formatFecha(iso) {
  try {
    return new Date(iso).toLocaleDateString("es-AR", {
      day: "2-digit", month: "2-digit", year: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function SubscriberList({ subscribers }) {
  const [copiado, setCopiado] = useState(false);
  // Los dados de baja se siguen viendo, marcados, pero no se cuentan ni se copian.
  const activos = (subscribers || []).filter((s) => !s.estado || s.estado === "activo");

  async function copiarEmails() {
    const emails = activos.map((s) => s.email).join(", ");
    try {
      await navigator.clipboard.writeText(emails);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Fallback: seleccionar manualmente no es ideal, avisamos.
      alert("No se pudo copiar automáticamente. Emails:\n\n" + emails);
    }
  }

  if (subscribers.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-400 text-sm">
        Todavía no hay suscriptores.
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-gray-500">
          {activos.length} {activos.length === 1 ? "suscriptor activo" : "suscriptores activos"}
          {subscribers.length > activos.length && ` · ${subscribers.length - activos.length} dados de baja`}
        </p>
        <button
          onClick={copiarEmails}
          className="rounded-lg bg-gray-900 text-white px-4 py-2 text-sm font-medium hover:bg-gray-800"
        >
          {copiado ? "✓ Emails copiados" : "Copiar todos los emails"}
        </button>
      </div>

      <p className="text-xs text-gray-400 mb-4">
        Tip: copiá los emails y pegalos en el campo <strong>CCO</strong> (copia oculta) de tu
        correo para avisar a todos sin que vean los emails de los demás.
      </p>

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Interés</th>
              <th className="px-4 py-3 font-medium">Búsqueda</th>
              <th className="px-4 py-3 font-medium">Fecha</th>
              <th className="px-4 py-3 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {subscribers.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <a href={`mailto:${s.email}`} className="text-gray-900 hover:underline">{s.email}</a>
                  {s.estado === "baja" && (
                    <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">Dado de baja</span>
                  )}
                  {s.source && (
                    <p className="mt-0.5 text-xs text-gray-400">{ORIGEN_LABEL[s.source] || s.source}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-700">{s.nombre || "—"}</td>
                <td className="px-4 py-3 text-gray-600">{INTERES_LABEL[s.interes] || "—"}</td>
                <td className="max-w-xs px-4 py-3 text-xs leading-relaxed text-gray-600">
                  {s.notas || "Sin preferencias"}
                </td>
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                  {formatFecha(s.ultima_alta || s.created_at)}
                  {volvioAAnotarse(s) && (
                    <p className="mt-0.5 text-xs text-gray-400">Se volvió a anotar · primera vez {formatFecha(s.created_at)}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <form action={removeSubscriber}>
                    <input type="hidden" name="id" value={s.id} />
                    <button type="submit" className="text-xs text-red-600 hover:text-red-800 hover:underline">
                      Borrar
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
