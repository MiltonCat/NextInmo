"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { usePerfilVisitante } from "@/hooks/usePerfilVisitante";
import { useLucia } from "@/components/LuciaProvider";
import { useDictado } from "@/hooks/useDictado";
import LuciaDot from "@/components/LuciaDot";
import PanelTasador, { TasarIcon, TASADOR_DISPONIBLE } from "@/components/PanelTasador";
import { precargarTasador } from "@/components/TasadorM2";

// 01/12/2026: el sitio se redujo a venta y alquiler. Salieron Invertir y
// Desarrollos (en 90 días, 27 y 29 usuarios); entra Vender, que es la puerta
// del propietario y de donde sale el catálogo.
const TABS = [
  { href: "/propiedades", label: "Comprar",  icon: <TabBuyIcon /> },
  { href: "/alquileres",  label: "Alquilar", icon: <TabKeyIcon /> },
  { href: "/vender",      label: "Vender",   icon: <TabSellIcon /> },
];

const SECONDARY_LINKS = [
  { href: "/nosotros",  label: "Nosotros" },
  { href: "/contacto",  label: "Contacto" },
];


const CONFETTI_COLORS = ["#E8325A", "#FFD700", "#4ECDC4", "#FF6B6B", "#96CEB4", "#A8D8EA"];


export default function Navbar() {
  const [scrolled, setScrolled]         = useState(false);
  // Panel del tasador de m² Patagonia (7/12/2026). Se abre desde "Tasar", con
  // /#tasar en la dirección o con el evento "catalan:abrir-tasador".
  const [tasarAbierto, setTasarAbierto] = useState(false);
  useEffect(() => {
    if (!TASADOR_DISPONIBLE) return undefined;
    const abrir = () => setTasarAbierto(true);
    const revisarHash = () => { if (window.location.hash === "#tasar") abrir(); };
    revisarHash();
    window.addEventListener("hashchange", revisarHash);
    window.addEventListener("catalan:abrir-tasador", abrir);
    // Cuando la página ya terminó de cargar, se baja el código del tasador (15 KB).
    const precarga = setTimeout(precargarTasador, 3000);
    return () => {
      clearTimeout(precarga);
      window.removeEventListener("hashchange", revisarHash);
      window.removeEventListener("catalan:abrir-tasador", abrir);
    };
  }, []);
  const [openState, setOpenState]       = useState({ pathname: null, menu: false, search: false });
  const [texto, setTexto]               = useState("");
  const { openLucia, luciaAbierta } = useLucia();
  const [confetti, setConfetti]         = useState([]);

  const router   = useRouter();
  const pathname = usePathname();
  const { favorites } = useFavorites();
  const perfil = usePerfilVisitante();
  const menuRef    = useRef(null);
  const searchRef  = useRef(null);
  const heartNavRef = useRef(null);

  const currentOpenState = openState.pathname === pathname
    ? openState
    : { pathname, menu: false, search: false };
  const menuOpen = currentOpenState.menu;
  const setMenuOpen = (menu) => setOpenState((previous) => ({
    ...(previous.pathname === pathname ? previous : { pathname, menu: false, search: false }),
    menu,
  }));
  const setSearchOpen = (search) => setOpenState((previous) => ({
    ...(previous.pathname === pathname ? previous : { pathname, menu: false, search: false }),
    search,
  }));

  useEffect(() => {
    const handler = () => {
      const rect = heartNavRef.current?.getBoundingClientRect();
      const ox = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const oy = rect ? rect.top + rect.height / 2 : 32;
      const pieces = Array.from({ length: 18 }, (_, i) => ({
        id: Date.now() + i,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        ox,
        oy,
        dx: `${(Math.random() - 0.5) * 180}px`,
        dy: `${(Math.random() - 0.6) * 160}px`,
        rot: `${(Math.random() - 0.5) * 720}deg`,
        size: `${Math.random() * 7 + 5}px`,
        isCircle: i % 2 === 0,
      }));
      setConfetti(pieces);
      setTimeout(() => setConfetti([]), 950);
    };
    window.addEventListener("favorite-added", handler);
    return () => window.removeEventListener("favorite-added", handler);
  }, []);

  const activeTab = TABS.find(t => pathname.startsWith(t.href)) ?? TABS[0];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      const closeMenu = menuRef.current && !menuRef.current.contains(e.target);
      const closeSearch = searchRef.current && !searchRef.current.contains(e.target);
      if (closeMenu || closeSearch) {
        setOpenState((previous) => ({
          ...previous,
          ...(closeMenu && { menu: false }),
          ...(closeSearch && { search: false }),
        }));
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  // El buscador ES Lucía (02/12/2026, pedido de Milton: «que sea Lucía la
  // que responde, completamente»). Lo que se escribe abre el chat de Lucía
  // —el mismo de las fichas, con todo: búsqueda en el catálogo, botones,
  // gráficos, audio, contacto por WhatsApp— y le manda la frase. Nada de una
  // copia aparte: es una sola Lucía. Las etiquetas «Entendimos» quedan como
  // atajo directo al catálogo.
  const tieneTexto = texto.trim().length > 0;
  // Micrófono (02/12/2026): se habla, el texto aparece en la barra y al
  // terminar la frase va sola a Lucía.
  const dictado = useDictado({
    onParcial: setTexto,
    onFinal: (frase) => { openLucia({ question: frase, autoSubmit: true, source: "buscador" }); setTexto(""); },
  });

  const irAlCatalogo = (frase) => {
    setSearchOpen(false);
    router.push(frase ? `/propiedades/?search=${encodeURIComponent(frase)}` : "/propiedades/");
  };

  const enviarBusqueda = (e) => {
    e?.preventDefault();
    if (luciaAbierta) { document.querySelector(".lucia-composer-input")?.focus(); return; }
    const frase = texto.trim();
    if (!frase) { irAlCatalogo(""); return; }
    openLucia({ question: frase, autoSubmit: true, source: "buscador" });
    setTexto("");
    setSearchOpen(false);
  };

  const campoBusqueda = ({ autoFocus = false } = {}) => (
    <form
      onSubmit={enviarBusqueda}
      role="search"
      aria-label="Buscar propiedades"
      className="w-full flex items-center gap-2 pl-4 pr-1.5 py-1 md:py-1.5 bg-white border border-gray-200 rounded-full shadow-md hover:shadow-lg focus-within:shadow-lg transition-shadow"
    >
      <input
        type="search"
        value={texto}
        onChange={(e) => { setTexto(e.target.value); dictado.limpiarAviso(); }}
        // Con Lucía abierta la charla sigue en su caja: la barra no se escribe
        // y un clic lleva el cursor al chat.
        readOnly={luciaAbierta}
        onClick={() => { if (luciaAbierta) document.querySelector(".lucia-composer-input")?.focus(); }}
        autoFocus={autoFocus}
        enterKeyHint="search"
        aria-label="Qué estás buscando"
        placeholder={dictado.escuchando ? "Te escucho…" : dictado.procesando ? "Entendiendo…" : dictado.aviso ? dictado.aviso : luciaAbierta ? "Seguí la charla con Lucía" : "Buscá o preguntale a Lucía…"}
        className="flex-1 min-w-0 bg-transparent py-1.5 text-base md:text-sm text-gray-900 outline-none placeholder:text-gray-400"
      />
      {/* El botón de buscar es Lucía (02/12/2026, pedido de Milton): mira
          el cursor y, si lo escrito es una pregunta, se pone a escuchar. */}
      {dictado.disponible && !luciaAbierta && (
        <button
          type="button"
          onClick={dictado.escuchando ? dictado.parar : dictado.empezar}
          disabled={dictado.procesando}
          aria-label={dictado.escuchando ? "Dejar de escuchar" : "Buscar por voz"}
          aria-pressed={dictado.escuchando}
          className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition-colors ${dictado.escuchando ? "animate-pulse bg-rose-600 text-white" : "text-gray-500 hover:bg-gray-100"}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[17px] w-[17px]"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0014 0" /><path d="M12 17v4" /></svg>
        </button>
      )}
      <button type="submit" aria-label="Preguntarle a Lucía" className="flex-shrink-0 rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">
        <LuciaDot size={36} estado={tieneTexto ? "escuchando" : "reposo"} />
      </button>
    </form>
  );

  return (
    <>
    {/* Regla de color de la barra: un solo acento rosa, el boton "Tasar mi
        propiedad". Todo lo demas —tab activo, lupa, favoritos, chip— va en
        grises. Antes competian cinco elementos rosas y ninguno destacaba. */}
    <nav className={`${pathname === "/" ? "hidden md:block" : ""} fixed top-0 left-0 right-0 w-full z-50 bg-white border-b transition-colors duration-300 ${scrolled ? "border-gray-200" : "border-gray-100"}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative" ref={searchRef}>

        {/* ── Fila 1 ── */}
        <div className="flex items-center h-14 md:h-16 gap-3 md:gap-4">

          {/* Logo */}
          <Link href="/" className="relative flex-shrink-0 isolate w-9 h-9 rounded-full overflow-hidden md:w-auto md:h-auto md:rounded-none md:overflow-visible">
            <picture>
              <source media="(max-width: 767px)" srcSet="/fondoMarca.webp" width="1200" height="1200" />
              <img src="/logo-catalan-navidad.png" alt="Catalán Propiedades" width="1230" height="179" className="block w-9 h-9 object-contain md:w-[145px] md:h-auto xl:w-[175px]" />
            </picture>
          </Link>

          {/* Tabs — desktop */}
          <div className="hidden md:flex items-center gap-1 flex-1 justify-center">
            {TABS.map(({ href, label, icon, desdeLg }) => {
              const active = pathname.startsWith(href);
              return (
                <Link key={href} href={href}
                  className={`group ${desdeLg ? "hidden lg:flex" : "flex"} items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-full transition-colors duration-200 ${
                    active
                      ? "text-gray-900 bg-gray-100"
                      : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  <span className={active ? "text-gray-900" : "text-gray-400 group-hover:text-gray-600"}>
                    {icon}
                  </span>
                  {label}
                </Link>
              );
            })}
            {TASADOR_DISPONIBLE && (
              <button
                type="button"
                onClick={() => setTasarAbierto(true)}
                aria-haspopup="dialog"
                className={`group relative flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-full transition-colors duration-200 ${
                  tasarAbierto ? "text-gray-900 bg-gray-100" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                <span className={tasarAbierto ? "text-gray-900" : "text-gray-400 group-hover:text-gray-600"}>
                  <TasarIcon className="h-4 w-4" />
                </span>
                Tasar
                {/* Punto rosa: distingue la herramienta sin competir con el CTA. */}
                <span className="absolute right-2.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Acá vivía el chip "Compartí tu barrio". Se bajó el 01/09/2026: la
              sección tiene el instrumento entero —formulario de 13 preguntas,
              moderación, agregados por barrio— y CERO opiniones publicadas. El
              lugar más caro de la barra, con puntito de novedad, apuntaba a la
              página que menos tiene para mostrar y le comía el clic a Comprar,
              Alquilar e Invertir.

              La sección no se tocó: sigue en el menú desplegable, en /barrios y
              en el blog. El chip vuelve cuando haya 10 o más opiniones
              aprobadas — está en el historial de git, con su ícono y su
              breakpoint xl. */}

          {/* Lupa compacta — solo visible al scrollear */}
          {scrolled && (
            <button
              onClick={() => openLucia({ source: "buscador" })}
              aria-label="Preguntarle a Lucía"
              className="hidden md:flex items-center justify-center w-9 h-9 rounded-full border border-gray-200 hover:border-gray-400 transition-colors flex-shrink-0"
            >
              <LuciaDot size={30} estado="reposo" />
            </button>
          )}

          {/* Acciones derecha */}
          <div className="flex items-center gap-2 flex-shrink-0 ml-auto" ref={menuRef}>

            {/* Favoritos */}
            <Link href="/favoritos" ref={heartNavRef} aria-label="Mis favoritos"
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
            >
              <HeartIcon filled={favorites.length > 0} className="h-4 w-4" />
              {favorites.length > 0 && <span>{favorites.length}</span>}
            </Link>

            {/* CTA */}
            <Link href="/vender"
              className="hidden sm:inline-flex items-center bg-rose-600 hover:bg-rose-500 text-white font-semibold px-4 py-2 rounded-full text-sm transition-colors shadow-sm whitespace-nowrap"
            >
              Publicar mi propiedad
            </Link>

            {/* Hamburguesa */}
            <div className="relative">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
                className="flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full border border-gray-200 hover:shadow-md hover:border-gray-300 transition-all"
              >
                <BurgerIcon className="h-4 w-4 text-gray-600" />
                {/* Tres estados, de mejor a peor: la foto de Google, la
                    inicial de quien entró por código, y el ícono genérico de
                    siempre para el visitante anónimo. Ver la propia cara acá
                    es lo que hace que el sitio se sienta propio. */}
                <span className="flex items-center justify-center w-7 h-7 rounded-full bg-gray-500 text-white overflow-hidden">
                  {perfil.avatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={perfil.avatar}
                      alt=""
                      width={28}
                      height={28}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 object-cover"
                    />
                  ) : perfil.inicial ? (
                    <span className="text-xs font-bold leading-none">{perfil.inicial}</span>
                  ) : (
                    <UserIcon className="h-5 w-5" />
                  )}
                </span>
              </button>

              {menuOpen && (
                <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-[60]">
                  <div className="md:hidden border-b border-gray-100">
                    {TABS.map(({ href, label }) => (
                      <Link key={href} href={href}
                        className={`flex items-center px-4 py-3 text-sm font-semibold transition-colors hover:bg-gray-50 ${pathname.startsWith(href) ? "text-rose-600" : "text-gray-700"}`}
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                  {SECONDARY_LINKS.map(({ href, label }) => (
                    <Link key={href} href={href}
                      className={`flex items-center px-4 py-3 text-sm transition-colors hover:bg-gray-50 ${pathname === href ? "text-rose-600 font-medium" : "text-gray-600"}`}
                    >
                      {label}
                    </Link>
                  ))}
                  <div className="sm:hidden border-t border-gray-100">
                    <Link href="/favoritos" className="flex items-center gap-2 px-4 py-3 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                      <HeartIcon filled={false} className="h-4 w-4" />
                      Mis favoritos{favorites.length > 0 ? ` (${favorites.length})` : ""}
                    </Link>
                  </div>
                  <div className="border-t border-gray-100 p-3">
                    <Link href="/vender"
                      className="flex items-center justify-center w-full bg-rose-600 hover:bg-rose-500 text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors"
                    >
                      Publicar mi propiedad
                    </Link>
                  </div>
                  <div className="border-t border-gray-100">
                    {/* Un solo enlace sirve para los dos estados: proxy.js manda a
                        /cuenta/login si no hay sesion, y muestra el panel si la hay.
                        Antes apuntaba a /admin, que no es la cuenta del visitante. */}
                    <Link href="/cuenta"
                      className="flex items-center gap-2 px-4 py-3 text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"
                    >
                      <UserIcon className="h-4 w-4" />
                      {perfil.nombre ? `Hola, ${perfil.nombre.split(" ")[0]}` : "Mi cuenta"}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Fila 2 — buscador de texto libre estilo Airbnb, colapsa al scrollear ── */}
        <div style={{
          maxHeight: scrolled ? "0px" : "60px",
          opacity: scrolled ? 0 : 1,
          overflow: "visible",
          transition: "max-height 350ms cubic-bezier(0.4,0,0.2,1), opacity 200ms ease",
          pointerEvents: scrolled ? "none" : "auto",
        }}>
          <div className="pb-2 md:pb-3 max-w-xl mx-auto">

            {campoBusqueda()}
          </div>
        </div>

        {/* El panel de categorías que se desplegaba debajo de la barra se sacó
            el 02/12/2026 (Milton: «ese recuadro no me gusta»). La barra solo
            escribe; Lucía responde. */}

      </div>
    </nav>

    {confetti.map((p) => (
      <span
        key={p.id}
        style={{
          position: "fixed",
          top: p.oy,
          left: p.ox,
          width: p.size,
          height: p.size,
          borderRadius: p.isCircle ? "50%" : "2px",
          background: p.color,
          "--dx": p.dx,
          "--dy": p.dy,
          "--rot": p.rot,
          animation: "confetti-fly 0.9s ease-out forwards",
          pointerEvents: "none",
          zIndex: 9999,
          transform: "translate(-50%, -50%)",
        }}
      />
    ))}
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-gray-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className={`grid ${TASADOR_DISPONIBLE ? "grid-cols-5" : "grid-cols-4"} px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5`}>
        {TABS.map(({ href, label, icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors ${
                active ? "text-rose-600 bg-rose-50" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <span className={active ? "text-rose-600" : "text-gray-400"}>{icon}</span>
              {label}
            </Link>
          );
        })}
        {TASADOR_DISPONIBLE && (
          <button
            type="button"
            onClick={() => setTasarAbierto(true)}
            aria-haspopup="dialog"
            className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors ${
              tasarAbierto ? "text-rose-600 bg-rose-50" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <span className={tasarAbierto ? "text-rose-600" : "text-gray-400"}><TasarIcon className="h-4 w-4" /></span>
            Tasar
            <span className="absolute right-[calc(50%-14px)] top-2 h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true" />
          </button>
        )}
        <Link
          href="/favoritos"
          className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors ${
            pathname.startsWith("/favoritos") ? "text-rose-600 bg-rose-50" : "text-gray-500 hover:text-gray-800"
          }`}
        >
          <HeartIcon filled={favorites.length > 0} className="h-4 w-4" />
          Favoritos
          {favorites.length > 0 && (
            <span className="absolute right-5 top-1.5 min-w-4 rounded-full bg-rose-600 px-1 text-center text-[10px] leading-4 text-white">
              {favorites.length}
            </span>
          )}
        </Link>
      </div>
    </nav>
    <PanelTasador abierto={tasarAbierto} onCerrar={() => {
      setTasarAbierto(false);
      if (window.location.hash === "#tasar") history.replaceState(null, "", window.location.pathname + window.location.search);
    }} />
    </>
  );
}

/* ── Íconos SVG ── */

function ChevronDownIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  );
}
function HeartIcon({ filled, className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={filled ? 0 : 2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  );
}
function UserIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 12a5 5 0 100-10 5 5 0 000 10zm0 2c-4.42 0-8 2.69-8 6v1h16v-1c0-3.31-3.58-6-8-6z" />
    </svg>
  );
}
function BurgerIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

/* Íconos de tipo de propiedad */
function StudioIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 7.125C2.25 6.504 2.754 6 3.375 6h6c.621 0 1.125.504 1.125 1.125v3.75c0 .621-.504 1.125-1.125 1.125h-6a1.125 1.125 0 01-1.125-1.125v-3.75zM14.25 8.625c0-.621.504-1.125 1.125-1.125h5.25c.621 0 1.125.504 1.125 1.125v8.25c0 .621-.504 1.125-1.125 1.125h-5.25a1.125 1.125 0 01-1.125-1.125v-8.25zM3.75 16.125c0-.621.504-1.125 1.125-1.125h5.25c.621 0 1.125.504 1.125 1.125v2.25c0 .621-.504 1.125-1.125 1.125h-5.25a1.125 1.125 0 01-1.125-1.125v-2.25z" />
    </svg>
  );
}
function TabBuyIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
    </svg>
  );
}
function TabKeyIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
    </svg>
  );
}
function TabSellIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
    </svg>
  );
}
function TabChartIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
    </svg>
  );
}
function TabBuildingIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
    </svg>
  );
}
function PHIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 21v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21m0 0h4.5V3.545M12.75 21h7.5V10.75M2.25 21h1.5m18 0h-18M2.25 9l4.5-1.636M18.75 3l-1.5.545m0 6.205l3 1m1.5.5l-1.5-.5M6.75 7.364V3h-3v18m3-13.636l10.5-3.819" />
    </svg>
  );
}
