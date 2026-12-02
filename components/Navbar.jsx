"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { usePerfilVisitante } from "@/hooks/usePerfilVisitante";
import { interpretarBusqueda } from "@/lib/buscarPropiedades.mjs";
import { pareceConsulta } from "@/lib/luciaAdvisor.mjs";
import RespuestaBuscador from "@/components/RespuestaBuscador";
import LuciaDot from "@/components/LuciaDot";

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

// Un ícono de línea por tipo, en vez del emoji con degradado de color que
// había antes (rosa casa, violeta depto, verde lote, ámbar cabaña). El color
// no aportaba información —el tipo ya está escrito debajo— y cuatro degradados
// juntos peleaban con el resto de la barra.
//
// Los cuatro íconos ya estaban definidos más abajo en este mismo archivo, sin
// que nadie los usara. Los campos bg/activeBg/text tampoco se usaban: el render
// solo leía `ring`.
const PROP_TYPES = [
  { type: "Casa", label: "Casa", Icon: HouseIcon },
  { type: "Departamento", label: "Depto / Mono", Icon: BuildingIcon },
  { type: "Lote", label: "Lote", Icon: LandIcon },
  { type: "Cabaña", label: "Cabaña", Icon: CabinIcon },
];

const CONFETTI_COLORS = ["#E8325A", "#FFD700", "#4ECDC4", "#FF6B6B", "#96CEB4", "#A8D8EA"];


export default function Navbar() {
  const [scrolled, setScrolled]         = useState(false);
  const [openState, setOpenState]       = useState({ pathname: null, menu: false, search: false });
  const [selectedType, setSelectedType] = useState("");
  const [texto, setTexto]               = useState("");
  const [pregunta, setPregunta]         = useState(null);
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
  const searchOpen = currentOpenState.search;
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

  const selectType = (type) => {
    setSelectedType(type);
    setSearchOpen(false);
    router.push(`/propiedades?type=${encodeURIComponent(type)}`);
  };

  // Buscador de texto libre (02/12/2026). Antes la barra solo abría las cuatro
  // categorías y no dejaba escribir. Ahora usa el mismo intérprete que Lucía
  // (lib/buscarPropiedades.mjs): entiende "casa con pileta", "2 dormitorios
  // centro" o "hasta 200 mil", y mientras se escribe muestra lo que entendió.
  // El catálogo (/propiedades) hace la búsqueda y, si la frase habla de
  // alquiler, pasa solo a esa pestaña.
  const entendido = interpretarBusqueda(texto);
  // Pregunta o búsqueda (02/12/2026): «¿conviene comprar ahora?» la responde
  // Lucía debajo de la barra (RespuestaBuscador); «casa con pileta» va al
  // catálogo. Decide pareceConsulta(), el mismo criterio del chat.
  const esPregunta = texto.trim().length > 3 && pareceConsulta(texto);

  const enviarBusqueda = (e) => {
    e?.preventDefault();
    const frase = texto.trim();
    if (esPregunta) {
      setPregunta(frase);
      setSearchOpen(true);
      return;
    }
    setSearchOpen(false);
    router.push(frase ? `/propiedades/?search=${encodeURIComponent(frase)}` : "/propiedades/");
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
        onChange={(e) => { setTexto(e.target.value); setPregunta(null); setSearchOpen(true); }}
        onFocus={() => setSearchOpen(true)}
        autoFocus={autoFocus}
        enterKeyHint="search"
        aria-label="Qué estás buscando"
        placeholder="Buscá una casa o preguntale a Lucía…"
        className="flex-1 min-w-0 bg-transparent py-1.5 text-sm text-gray-900 outline-none placeholder:text-gray-400"
      />
      {/* El botón de buscar es Lucía (02/12/2026, pedido de Milton): mira
          el cursor y, si lo escrito es una pregunta, se pone a escuchar. */}
      <button type="submit" aria-label={esPregunta ? "Preguntarle a Lucía" : "Buscar"} className="flex-shrink-0 rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">
        <LuciaDot size={36} estado={esPregunta ? "escuchando" : "reposo"} />
      </button>
    </form>
  );

  const clearType = (e) => {
    e?.stopPropagation();
    setSelectedType("");
    router.push("/propiedades");
  };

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
              <img src="/logo-catalan.png" alt="Catalán Propiedades" width="1230" height="142" className="block w-9 h-9 object-contain md:w-[145px] md:h-auto xl:w-[175px]" />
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
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Buscar propiedades"
              className={`hidden md:flex items-center justify-center w-9 h-9 rounded-full border transition-colors flex-shrink-0 ${
                searchOpen
                  ? "border-gray-900 bg-white"
                  : "border-gray-200 hover:border-gray-400"
              }`}
            >
              <LuciaDot size={30} estado={searchOpen ? "escuchando" : "reposo"} />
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

        {/* Panel de categorías — accesible desde lupa scrolled o trigger fila 2 */}
        {searchOpen && (
          <div
            style={{
              position: "absolute",
              top: "100%",
              left: "50%",
              transform: "translateX(-50%)",
              width: "min(calc(100% - 2rem), 36rem)",
              marginTop: 8,
              zIndex: 60,
            }}
            className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
          >
            <div className="p-4">
              {/* Con la barra colapsada (al scrollear) el campo vive acá. */}
              {scrolled && <div className="mb-4">{campoBusqueda({ autoFocus: true })}</div>}

              {pregunta && (
                <div className="mb-4 max-h-[60vh] overflow-y-auto">
                  <RespuestaBuscador pregunta={pregunta} />
                </div>
              )}

              {!pregunta && esPregunta && (
                <p className="mb-4 text-sm text-gray-600">
                  Apretá <strong>Enter</strong> y te responde Lucía.
                </p>
              )}

              {!pregunta && !esPregunta && entendido.etiquetas.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Entendimos</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {entendido.etiquetas.map((etiqueta) => (
                      <span key={etiqueta.clave} className="inline-flex min-h-8 items-center rounded-full border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-800">
                        {etiqueta.texto}
                      </span>
                    ))}
                    <button
                      type="button"
                      onMouseDown={enviarBusqueda}
                      className="ml-auto inline-flex min-h-8 items-center rounded-full bg-gray-900 px-4 text-xs font-bold text-white hover:bg-gray-700"
                    >
                      Ver propiedades →
                    </button>
                  </div>
                </div>
              )}

              {/* Con una respuesta de Lucía en pantalla, los tipos sobran. */}
              {!pregunta && (<>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                {texto.trim() ? "O elegí un tipo" : "¿Qué tipo de propiedad buscás?"}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PROP_TYPES.map(({ type, label, Icon }) => {
                  const active = selectedType === type;
                  return (
                    <button
                      key={type}
                      onMouseDown={() => selectType(type)}
                      className={`flex flex-col items-center justify-center gap-2 rounded-xl h-24 sm:h-28 bg-white border transition-colors duration-200 ${
                        active
                          ? "border-gray-900 text-gray-900"
                          : "border-gray-200 text-gray-500 hover:border-gray-400 hover:text-gray-900"
                      }`}
                    >
                      <Icon />
                      <span className="text-xs font-semibold leading-tight text-center px-1">{label}</span>
                    </button>
                  );
                })}
              </div>
              {selectedType && (
                <button
                  onMouseDown={clearType}
                  className="mt-3 w-full text-center text-xs text-gray-500 hover:text-rose-600 font-medium py-2 border-t border-gray-100 transition-colors"
                >
                  Ver todas las propiedades
                </button>
              )}
              </>)}
            </div>
          </div>
        )}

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
      <div className="grid grid-cols-4 px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5">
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
function XIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

/* Íconos de tipo de propiedad */
function HouseIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
    </svg>
  );
}
function BuildingIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
    </svg>
  );
}
function LandIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  );
}
function CabinIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3L2 10h3v10h14V10h3L12 3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 20v-6h6v6" />
    </svg>
  );
}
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
