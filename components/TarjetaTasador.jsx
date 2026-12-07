"use client";
import { useAnalytics } from "@/hooks/useAnalytics";
import { TASADOR_DISPONIBLE } from "@/components/PanelTasador";

// Cuarta tarjeta de "Comprar, alquilar o vender" (7/12/2026).
//
// Se destaca con el rosa de la marca en su tono más suave: se distingue de las
// otras tres sin competir con ellas. Abre el mismo panel del tasador que el
// botón "Tasar" del menú (evento "catalan:abrir-tasador", que escucha Navbar),
// así la experiencia es una sola en todo el sitio.
export default function TarjetaTasador() {
  const { trackEvent } = useAnalytics();
  if (!TASADOR_DISPONIBLE) return null;

  const abrir = () => {
    trackEvent("home_intent_value", { intent: "value", placement: "home_guided_entry", page_path: "/" });
    window.dispatchEvent(new Event("catalan:abrir-tasador"));
  };

  return (
    <button
      type="button"
      onClick={abrir}
      aria-haspopup="dialog"
      className="group flex min-h-52 flex-col rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-rose-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
    >
      <div className="mb-5 flex items-center justify-between">
        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-rose-600 ring-1 ring-rose-200">
          Gratis · 1 minuto
        </span>
        <span
          aria-hidden="true"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-rose-600 transition-colors group-hover:bg-rose-600 group-hover:text-white"
        >
          →
        </span>
      </div>
      <h3 className="text-lg font-black leading-snug text-gray-900">¿Cuánto vale la tuya?</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">
        Tasala online con datos del mercado local: rango de publicación, valor por m² y cómo se compara con tu barrio.
      </p>
      <span className="mt-5 text-sm font-bold text-rose-600 group-hover:text-rose-500">Tasar ahora →</span>
    </button>
  );
}
