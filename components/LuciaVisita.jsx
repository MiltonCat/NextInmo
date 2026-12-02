"use client";
import { useMemo, useState } from "react";
import { HORARIOS_VISITA, proximosDiasDeVisita, mensajeVisita } from "@/lib/visitaLucia.mjs";
import { whatsappUrl } from "@/lib/whatsapp";

// Pedido de visita dentro de la charla con Lucía (02/12/2026). La persona
// elige la propiedad (si Lucía mostró varias), el día y la franja, deja nombre
// y WhatsApp, y el pedido sale por WhatsApp a Milton para que lo confirme.
//
// El botón final es un enlace a WhatsApp y no un window.open después de
// guardar: en el celular un window.open fuera del gesto del dedo lo bloquea el
// navegador. El registro en el CRM va en el mismo clic (onPedir).
export default function LuciaVisita({ propiedades = [], contacto = null, onPedir }) {
  const dias = useMemo(() => proximosDiasDeVisita(new Date(), 5), []);
  const [propiedadId, setPropiedadId] = useState(propiedades.length === 1 ? propiedades[0].id : null);
  const [dia, setDia] = useState(null);
  const [horario, setHorario] = useState(null);
  const [nombre, setNombre] = useState(contacto?.nombre || "");
  const [telefono, setTelefono] = useState(contacto?.telefono || "");
  const [enviado, setEnviado] = useState(false);

  const propiedad = propiedades.find((p) => String(p.id) === String(propiedadId)) || null;
  const diaElegido = dias.find((d) => d.clave === dia) || null;
  const listo = propiedad && diaElegido && horario && nombre.trim().length >= 2 && telefono.replace(/\D/g, "").length >= 6;
  const mensaje = listo ? mensajeVisita({ propiedad, dia: diaElegido.largo, horario, nombre: nombre.trim(), telefono: telefono.trim() }) : "";

  if (enviado) {
    return (
      <div className="lucia-content-card mt-2 p-3 text-sm">
        <p className="font-semibold text-gray-900">Pedido de visita enviado</p>
        <p className="mt-1 text-gray-600">{propiedad?.title} · {diaElegido?.largo} · {horario} hs. Milton te confirma por WhatsApp.</p>
      </div>
    );
  }

  const chip = (activo) => `lucia-quick-reply px-3 py-1.5 text-xs ${activo ? "!border-rose-500 !bg-rose-50 !text-rose-700" : ""}`;

  return (
    <div className="lucia-content-card mt-2 space-y-3 p-3 text-sm">
      {propiedades.length > 1 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-gray-500">¿Cuál querés ver?</p>
          <div className="flex flex-wrap gap-1.5">
            {propiedades.map((p) => (
              <button key={p.id} type="button" onClick={() => setPropiedadId(p.id)} className={chip(String(p.id) === String(propiedadId))}>
                {p.title?.length > 34 ? `${p.title.slice(0, 32)}…` : p.title}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <p className="mb-1.5 text-xs font-semibold text-gray-500">Día</p>
        <div className="flex flex-wrap gap-1.5">
          {dias.map((d) => (
            <button key={d.clave} type="button" onClick={() => setDia(d.clave)} className={chip(d.clave === dia)}>{d.corto}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-gray-500">Horario</p>
        <div className="flex flex-wrap gap-1.5">
          {HORARIOS_VISITA.map((h) => (
            <button key={h} type="button" onClick={() => setHorario(h)} className={chip(h === horario)}>{h}</button>
          ))}
        </div>
      </div>
      {!contacto && (
        <div className="grid gap-2">
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" autoComplete="name" maxLength={100}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-base outline-none focus:border-gray-400 md:text-sm" />
          <input type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Tu WhatsApp" autoComplete="tel" maxLength={40}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-base outline-none focus:border-gray-400 md:text-sm" />
        </div>
      )}
      {listo ? (
        <a
          href={whatsappUrl(mensaje)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            setEnviado(true);
            onPedir?.({ propiedad, dia: diaElegido.largo, horario, nombre: nombre.trim(), telefono: telefono.trim() });
          }}
          className="block w-full rounded-full bg-rose-600 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-rose-500"
        >
          Pedir la visita por WhatsApp
        </a>
      ) : (
        <p className="text-xs text-gray-500">
          {!propiedad ? "Elegí la propiedad." : !diaElegido ? "Elegí un día." : !horario ? "Elegí un horario." : "Dejá tu nombre y WhatsApp."}
        </p>
      )}
    </div>
  );
}
