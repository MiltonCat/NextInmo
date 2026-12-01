"use client";
import { useState } from "react";
import { WA_NUMBER } from "@/config";
import { registrarConsulta } from "@/lib/registrarConsulta";
import { useAnalytics } from "@/hooks/useAnalytics";

// Formulario de /vender (01/12/2026). Reemplaza al tasador automático mientras
// el motor de m² Patagonia no se pueda integrar: el propietario deja cuatro
// datos y Milton tasa a mano. Con poco catálogo, este contacto vale más que un
// número automático: es una conversación con alguien que tiene una propiedad.
//
// No muestra ninguna estimación: lo que no calcula un humano o el motor no se
// publica. Guarda en el CRM (tipo "tasacion") y abre WhatsApp con los datos.
const OPERACIONES = ["Vender", "Alquilar"];
const TIPOS = ["Casa", "Departamento", "Cabaña", "Lote", "Otro"];

const campo =
  "w-full px-3.5 py-3 border border-gray-200 rounded-lg text-sm text-gray-900 bg-white " +
  "placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900/10 " +
  "focus:border-gray-900 transition";
const etiqueta = "block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2";

const VACIO = { operacion: "Vender", tipo: "", ubicacion: "", superficie: "", nombre: "", whatsapp: "" };

function Opciones({ opciones, valor, onChange, columnas }) {
  return (
    <div className={`grid gap-2 ${columnas}`}>
      {opciones.map((op) => {
        const activo = valor === op;
        return (
          <button
            key={op}
            type="button"
            onClick={() => onChange(op)}
            aria-pressed={activo}
            className={`py-2.5 px-2 rounded-lg border text-sm font-medium transition ${
              activo
                ? "border-gray-900 bg-gray-900 text-white"
                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
            }`}
          >
            {op}
          </button>
        );
      })}
    </div>
  );
}

export default function TasacionSinCargo() {
  const [form, setForm] = useState(VACIO);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState("");
  const { trackTasacionSubmit, trackWhatsAppClick, trackEvent } = useAnalytics();

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const setValor = (field) => (valor) => setForm((prev) => ({ ...prev, [field]: valor }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.tipo || !form.ubicacion.trim() || !form.nombre.trim() || !form.whatsapp.trim()) {
      setError("Completá tipo, ubicación, nombre y WhatsApp para poder tasarla.");
      return;
    }
    setError("");

    registrarConsulta({
      tipo: "tasacion",
      nombre: form.nombre,
      telefono: form.whatsapp,
      mensaje: `Quiere ${form.operacion.toLowerCase()} — tasación sin cargo`,
      detalle: {
        operacion: form.operacion,
        tipoPropiedad: form.tipo,
        ubicacion: form.ubicacion,
        superficie: form.superficie || null,
        origen_formulario: "vender_tasacion_sin_cargo",
      },
    });

    const msg = encodeURIComponent(
      `Hola Milton, soy ${form.nombre.trim()}. Quiero ${form.operacion.toLowerCase()} mi propiedad y pedir una tasación sin cargo.\n\n` +
      `• Tipo: ${form.tipo}\n` +
      `• Ubicación: ${form.ubicacion.trim()}\n` +
      `${form.superficie ? `• Superficie: ${form.superficie} m²\n` : ""}` +
      `\nMi WhatsApp: ${form.whatsapp.trim()}`
    );
    trackTasacionSubmit({ propertyType: form.tipo, zone: form.ubicacion.trim() });
    trackEvent("generate_lead", { form: "vender_tasacion_sin_cargo", operacion: form.operacion });
    trackWhatsAppClick(null, "vender_tasacion_sin_cargo");
    window.open(`https://wa.me/${WA_NUMBER}?text=${msg}`, "_blank");
    setEnviado(true);
  };

  if (enviado) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-lg font-bold text-gray-900">Te abrimos WhatsApp con los datos cargados</p>
        <p className="text-gray-500 text-sm max-w-sm leading-relaxed">
          Milton revisa cada pedido personalmente y te responde para coordinar la tasación.
        </p>
        <button
          onClick={() => { setEnviado(false); setForm(VACIO); }}
          className="mt-2 text-gray-900 text-sm font-semibold underline underline-offset-4"
        >
          Pedir otra tasación
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div>
        <span className={etiqueta}>Quiero</span>
        <Opciones opciones={OPERACIONES} valor={form.operacion} onChange={setValor("operacion")} columnas="grid-cols-2" />
      </div>
      <div>
        <span className={etiqueta}>Tipo de propiedad</span>
        <Opciones opciones={TIPOS} valor={form.tipo} onChange={setValor("tipo")} columnas="grid-cols-3 sm:grid-cols-5" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-4">
        <div>
          <label htmlFor="ts-ubicacion" className={etiqueta}>Dirección o barrio</label>
          <input id="ts-ubicacion" className={campo} value={form.ubicacion} onChange={set("ubicacion")} placeholder="Ej.: Villegas 800 / Vega Maipú" maxLength={200} />
        </div>
        <div>
          <label htmlFor="ts-superficie" className={etiqueta}>m² (opcional)</label>
          <input id="ts-superficie" className={campo} value={form.superficie} onChange={set("superficie")} inputMode="numeric" placeholder="Ej.: 90" maxLength={10} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="ts-nombre" className={etiqueta}>Tu nombre</label>
          <input id="ts-nombre" className={campo} value={form.nombre} onChange={set("nombre")} autoComplete="name" maxLength={200} />
        </div>
        <div>
          <label htmlFor="ts-whatsapp" className={etiqueta}>Tu WhatsApp</label>
          <input id="ts-whatsapp" className={campo} value={form.whatsapp} onChange={set("whatsapp")} type="tel" autoComplete="tel" placeholder="Ej.: 2972 123456" maxLength={50} />
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <button type="submit" className="w-full bg-rose-600 hover:bg-rose-500 text-white font-semibold px-6 py-3 rounded-full text-sm transition-colors">
        Pedir tasación sin cargo
      </button>
      <p className="text-xs text-gray-400 text-center">Sin compromiso. Te respondemos por WhatsApp.</p>
    </form>
  );
}
