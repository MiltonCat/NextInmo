"use client";
import { useState } from "react";
import { registrarConsulta } from "@/lib/registrarConsulta";
import { useAnalytics } from "@/hooks/useAnalytics";

// Cartel de «Próximamente» en la ficha (02/12/2026). La propiedad todavía no
// salió a la venta: la persona deja nombre y WhatsApp y Milton le avisa antes
// de publicarla. Queda en el CRM como consulta de tipo "proximamente".
export default function AvisameProximamente({ property }) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState("");
  const { trackEvent } = useAnalytics();

  const enviar = (e) => {
    e.preventDefault();
    if (nombre.trim().length < 2 || telefono.replace(/\D/g, "").length < 6) {
      setError("Dejá tu nombre y un WhatsApp para avisarte.");
      return;
    }
    registrarConsulta({
      tipo: "proximamente",
      nombre: nombre.trim(),
      telefono: telefono.trim(),
      mensaje: "Quiere que le avisemos antes de publicar esta propiedad.",
      property_id: property.id,
      property_title: property.title,
      detalle: { origen: "ficha_proximamente", ubicacion: property.location || null },
    });
    trackEvent("proximamente_avisame", { property_id: property.id });
    setEnviado(true);
  };

  return (
    <div className="border-b border-rose-100 bg-rose-50 px-4 py-4">
      <div className="mx-auto max-w-6xl sm:px-2 lg:px-4">
        <p className="text-xs font-bold uppercase tracking-widest text-rose-600">Próximamente</p>
        {enviado ? (
          <p className="mt-1 text-sm font-semibold text-gray-900">Listo. Te avisamos por WhatsApp antes de publicarla.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-800">
              Todavía no está publicada. Anotate y te avisamos <strong>antes que a nadie</strong>.
            </p>
            <form onSubmit={enviar} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input value={nombre} onChange={(e) => { setNombre(e.target.value); setError(""); }} placeholder="Tu nombre" autoComplete="name" maxLength={100}
                className="min-w-0 flex-1 rounded-full border border-rose-200 bg-white px-4 py-2.5 text-base outline-none focus:border-rose-400 sm:text-sm" />
              <input value={telefono} onChange={(e) => { setTelefono(e.target.value); setError(""); }} placeholder="Tu WhatsApp" type="tel" autoComplete="tel" maxLength={40}
                className="min-w-0 flex-1 rounded-full border border-rose-200 bg-white px-4 py-2.5 text-base outline-none focus:border-rose-400 sm:text-sm" />
              <button type="submit" className="rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500">
                Avisame primero
              </button>
            </form>
            {error && <p className="mt-2 text-xs text-rose-700">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}
