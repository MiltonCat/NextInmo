import Link from "next/link";

// Atajos de búsqueda debajo del buscador (02/12/2026). Un toque lleva al
// catálogo con esa búsqueda ya hecha. Cada palabra está entre las que el
// buscador entiende con sinónimos (lib/buscarPropiedades.mjs): «pileta»
// encuentra piscina, «centro» encuentra céntrico, «cochera» encuentra garaje.
const ATAJOS = [
  { texto: "Vista al lago", busqueda: "vista lago" },
  { texto: "En el centro", busqueda: "centro" },
  { texto: "Con pileta", busqueda: "pileta" },
  { texto: "Con quincho", busqueda: "quincho" },
  { texto: "Con cochera", busqueda: "cochera" },
  { texto: "A estrenar", busqueda: "a estrenar" },
  { texto: "Lotes", busqueda: "lote" },
];

export default function AtajosBusqueda({ oscuro = false, className = "" }) {
  const chip = oscuro
    ? "border-white/30 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm"
    : "border-gray-200 bg-white text-gray-800 hover:border-gray-400";
  return (
    <nav aria-label="Atajos de búsqueda" className={`-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:flex-wrap md:px-0 ${className}`}>
      {ATAJOS.map((a) => (
        <Link
          key={a.texto}
          href={`/propiedades/?search=${encodeURIComponent(a.busqueda)}`}
          className={`inline-flex min-h-9 shrink-0 items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors ${chip}`}
        >
          {a.texto}
        </Link>
      ))}
    </nav>
  );
}
