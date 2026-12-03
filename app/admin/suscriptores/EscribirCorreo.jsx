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

// Plantillas: solo arrancan el texto. Lo que va entre [corchetes] hay que
// completarlo; el panel no deja mandar si queda alguno.
const TIPOS = [
  { valor: "libre", etiqueta: "Mensaje libre", asunto: "", mensaje: "" },
  {
    valor: "precio",
    etiqueta: "Bajó de precio",
    asunto: "Bajó de precio: [propiedad]",
    mensaje: "Te escribo porque bajó el precio de esta propiedad. Antes estaba en [precio anterior] y ahora está en [precio nuevo].\n\nSi te interesa verla, respondeme este correo o escribime por WhatsApp y coordinamos.",
    conPropiedad: true,
  },
  {
    valor: "disponible",
    etiqueta: "Volvió a estar disponible",
    asunto: "Volvió a estar disponible: [propiedad]",
    mensaje: "Esta propiedad volvió a estar disponible. [Contá por qué, si querés: se cayó la operación, el dueño la volvió a ofrecer…]\n\nSi te interesa verla, respondeme este correo y coordinamos.",
    conPropiedad: true,
  },
  {
    valor: "seleccion",
    etiqueta: "Selección de propiedades",
    asunto: "[Título de la selección, ej.: Casas para entrar ya en San Martín]",
    mensaje: "Te armé una selección de propiedades que creo que te pueden interesar. [Contá el criterio: por qué estas y para quién son.]",
    conPropiedad: true,
  },
  {
    valor: "blog",
    etiqueta: "Nota nueva del blog",
    asunto: "[Título o tema de la nota]",
    mensaje: "Publicamos una nota nueva en el blog. [Contá en dos líneas de qué se trata y a quién le sirve.]",
    conNota: true,
  },
  {
    valor: "mercado",
    etiqueta: "Novedad del mercado",
    asunto: "[Qué cambió en el mercado]",
    mensaje: "[Contá la novedad: un cambio de precios, una ley, el crédito, la temporada… y qué significa para quien quiere comprar, vender o alquilar en San Martín.]",
  },
];

function grupoDe(s) {
  return GRUPOS.some((g) => g.valor === s.interes) ? s.interes : "sin";
}

export default function EscribirCorreo({ subscribers, propiedades = [], notas = [] }) {
  const [state, formAction, pending] = useActionState(escribirASuscriptores, undefined);
  const [abierto, setAbierto] = useState(false);
  const [elegidos, setElegidos] = useState(() => new Set(GRUPOS.map((g) => g.valor)));
  const [confirmo, setConfirmo] = useState(false);
  const [tipo, setTipo] = useState("libre");
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [elegidas, setElegidas] = useState(() => new Set());

  const tipoActual = TIPOS.find((t) => t.valor === tipo) || TIPOS[0];

  function elegirTipo(valor) {
    const t = TIPOS.find((x) => x.valor === valor) || TIPOS[0];
    setTipo(valor);
    setAsunto(t.asunto);
    setMensaje(t.mensaje);
    setConfirmo(false);
  }

  function alternarPropiedad(id) {
    setElegidas((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }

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
          Tipo de novedad
          <select
            value={tipo}
            onChange={(e) => elegirTipo(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal"
          >
            {TIPOS.map((t) => (
              <option key={t.valor} value={t.valor}>{t.etiqueta}</option>
            ))}
          </select>
          <span className="mt-1 block text-xs font-normal text-gray-500">
            Arranca el texto por vos. Lo que está entre [corchetes] completalo o borralo.
          </span>
        </label>

        <label className="block text-sm font-medium text-gray-800">
          Asunto
          <input
            name="asunto"
            required
            maxLength={150}
            value={asunto}
            onChange={(e) => setAsunto(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal"
          />
        </label>

        <label className="block text-sm font-medium text-gray-800">
          Mensaje
          <textarea
            name="mensaje"
            required
            rows={9}
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder={"Escribí como en un correo normal. Dejá una línea en blanco entre párrafos.\nLos enlaces (https://...) quedan clickeables. El saludo \"Hola, <nombre>\" y tu firma se agregan solos."}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal leading-relaxed"
          />
        </label>

        <fieldset>
          <legend className="text-sm font-medium text-gray-800">
            Propiedades para mostrar {tipoActual.conPropiedad && <span className="font-normal text-rose-600">(elegí al menos una)</span>}
          </legend>
          <p className="text-xs text-gray-500">Salen como tarjeta con foto, precio y enlace, debajo del mensaje. Opcional.</p>
          <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-gray-200 p-2">
            {propiedades.length === 0 && <p className="p-2 text-sm text-gray-400">No se pudo cargar el catálogo.</p>}
            {propiedades.map((p) => (
              <label key={p.id} className="flex items-center gap-2 rounded px-2 py-1 text-sm text-gray-800 hover:bg-gray-50">
                <input
                  type="checkbox"
                  name="propiedad"
                  value={p.id}
                  checked={elegidas.has(p.id)}
                  onChange={() => alternarPropiedad(p.id)}
                />
                <span className="text-gray-400">#{p.id}</span> {p.title}
                <span className="ml-auto text-xs text-gray-500">{p.alquiler ? "Alquiler" : "Venta"}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block text-sm font-medium text-gray-800">
          Nota del blog para mostrar <span className="font-normal text-gray-500">(opcional)</span>
          <select name="nota" defaultValue="" className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal">
            <option value="">Ninguna</option>
            {notas.map((n) => (
              <option key={n.id} value={n.id}>{n.title}</option>
            ))}
          </select>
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
