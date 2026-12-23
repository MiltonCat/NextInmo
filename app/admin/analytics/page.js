import Link from "next/link";
import { requireUser } from "@/lib/auth";
import {
  isAnalyticsConfigured,
  getAnalyticsOverview,
  normalizeRange,
  summarizeCauses,
  canalES,
  dispositivoES,
  eventoES,
} from "@/lib/analytics";
import {
  isSearchConsoleConfigured,
  getSearchConsoleOverview,
  getSeoRadar,
} from "@/lib/searchConsole";
import TrendChart from "./TrendChart";
import NoTrackToggle from "@/components/NoTrackToggle";

// La API de GA4 usa gRPC: necesita runtime Node, y los datos siempre frescos.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RANGOS = [
  { dias: 7, label: "7 días" },
  { dias: 28, label: "28 días" },
  { dias: 90, label: "90 días" },
];

const nf = new Intl.NumberFormat("es-AR");
const formatNum = (n) => nf.format(Math.round(n || 0));
const formatPct = (n) => `${(n || 0).toFixed(1)}%`;
function formatDuration(seg) {
  const s = Math.round(seg || 0);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

// Pastilla con la variación vs. el periodo anterior. lowerIsBetter invierte los
// colores para métricas donde bajar es bueno (ej. % de rebote).
function Delta({ pct, lowerIsBetter = false }) {
  const up = pct > 0;
  const flat = pct === 0;
  const bueno = flat ? null : lowerIsBetter ? !up : up;
  const color = flat
    ? "text-gray-400 bg-gray-100"
    : bueno
      ? "text-green-700 bg-green-50"
      : "text-rose-700 bg-rose-50";
  const flecha = flat ? "→" : up ? "▲" : "▼";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${color}`}>
      {flecha} {pct > 0 ? "+" : ""}{pct}%
    </span>
  );
}

function KpiCard({ label, value, pct, lowerIsBetter = false, prev }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <span className="text-3xl font-black text-gray-900">{value}</span>
        <Delta pct={pct} lowerIsBetter={lowerIsBetter} />
      </div>
      <p className="mt-1 text-xs text-gray-400">Antes: {prev}</p>
    </div>
  );
}

// CTR llega como fracción (0..1) y la posición como número (1 = primero).
const formatCtr = (n) => `${((n || 0) * 100).toFixed(1)}%`;
const formatPos = (n) => (n ? n.toFixed(1) : "—");

// Tarjeta de KPI compacta para Search Console (acepta valores ya formateados).
function GscKpiCard({ label, value, pct, lowerIsBetter = false, prev, hint }) {
  return (
    <div className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-indigo-500">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <span className="text-3xl font-black text-gray-900">{value}</span>
        <Delta pct={pct} lowerIsBetter={lowerIsBetter} />
      </div>
      <p className="mt-1 text-xs text-gray-400">
        {hint ? hint : `Antes: ${prev}`}
      </p>
    </div>
  );
}

// Sección completa de Google Search Console: visibilidad real en Google.
function SearchConsoleSection({ data, error, configured }) {
  const Title = (
    <div className="flex items-center gap-2">
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-xs font-black text-white">G</span>
      <div>
        <p className="text-sm font-semibold text-gray-900">Visibilidad en Google (Search Console)</p>
        <p className="text-xs text-gray-400">
          Cuánta gente te VE y te busca en Google — incluye a quienes los bloqueadores ocultan a GA4.
        </p>
      </div>
    </div>
  );

  if (!configured) {
    return (
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5">
        {Title}
        <p className="mt-3 text-sm text-indigo-900">
          Falta una variable para leer Search Console. Agregá <code>GSC_SITE_URL</code> (ej.{" "}
          <code>sc-domain:catalanpropiedades.com.ar</code>) en <code>.env.local</code> y en Vercel, y
          dale acceso de <strong>Lector</strong> al email de la cuenta de servicio dentro de Search
          Console (Configuración → Usuarios y permisos). Usa las mismas credenciales que GA4.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
        {Title}
        <p className="mt-3 text-sm text-rose-900">
          Google rechazó la consulta de Search Console. Verificá que la cuenta de servicio tenga
          acceso a la propiedad y que <code>GSC_SITE_URL</code> coincida exactamente con la propiedad
          (dominio vs. URL).
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-white/60 p-3 text-xs text-rose-800">{error}</pre>
      </div>
    );
  }

  const { kpis, queries, pages } = data;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">{Title}</div>

      {/* KPIs de búsqueda */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <GscKpiCard label="Impresiones" value={formatNum(kpis.impressions.current)} pct={kpis.impressions.changePct} prev={formatNum(kpis.impressions.previous)} />
        <GscKpiCard label="Clics" value={formatNum(kpis.clicks.current)} pct={kpis.clicks.changePct} prev={formatNum(kpis.clicks.previous)} />
        <GscKpiCard label="CTR" value={formatCtr(kpis.ctr.current)} pct={kpis.ctr.changePct} prev={formatCtr(kpis.ctr.previous)} />
        <GscKpiCard label="Posición media" value={formatPos(kpis.position.current)} pct={kpis.position.changePct} lowerIsBetter hint={`Antes: ${formatPos(kpis.position.previous)} · más bajo = mejor`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top búsquedas */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="mb-1 text-sm font-semibold text-gray-900">Qué busca la gente para encontrarte</p>
          <p className="mb-3 text-xs text-gray-400">Términos con más clics desde Google</p>
          <div className="space-y-2">
            {queries.map((q) => (
              <div key={q.query} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-gray-700" title={q.query}>{q.query}</span>
                <span className="w-16 text-right tabular-nums text-gray-400" title="Impresiones">{formatNum(q.impressions)}</span>
                <span className="w-12 text-right tabular-nums font-semibold text-gray-900" title="Clics">{formatNum(q.clicks)}</span>
                <span className="w-12 text-right tabular-nums text-indigo-600" title="Posición media">{formatPos(q.position)}</span>
              </div>
            ))}
            {queries.length === 0 && <p className="text-sm text-gray-400">Sin datos todavía.</p>}
          </div>
          <p className="mt-3 text-[11px] text-gray-400">Columnas: impresiones · clics · posición</p>
        </div>

        {/* Top páginas en búsqueda */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="mb-1 text-sm font-semibold text-gray-900">Páginas que más entran por Google</p>
          <p className="mb-3 text-xs text-gray-400">Tus páginas mejor posicionadas</p>
          <div className="space-y-2">
            {pages.map((p) => (
              <div key={p.page} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-gray-700" title={p.page}>{p.page}</span>
                <span className="w-16 text-right tabular-nums text-gray-400" title="Impresiones">{formatNum(p.impressions)}</span>
                <span className="w-12 text-right tabular-nums font-semibold text-gray-900" title="Clics">{formatNum(p.clicks)}</span>
                <span className="w-12 text-right tabular-nums text-indigo-600" title="Posición media">{formatPos(p.position)}</span>
              </div>
            ))}
            {pages.length === 0 && <p className="text-sm text-gray-400">Sin datos todavía.</p>}
          </div>
          <p className="mt-3 text-[11px] text-gray-400">Columnas: impresiones · clics · posición</p>
        </div>
      </div>
    </div>
  );
}

function SeoRadarSection({ data, error, configured }) {
  if (!configured) return null;

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <p className="font-semibold">Radar SEO temporalmente no disponible</p>
        <p className="mt-1 text-xs">El resto de Search Console sigue funcionando. Volvé a intentar más tarde.</p>
      </div>
    );
  }

  if (!data) return null;

  return (
    <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600 text-xs font-black text-white">SEO</span>
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Radar automático de oportunidades</h2>
              <p className="text-xs text-gray-400">Cruza página + búsqueda y prioriza CTR, posición e intención comercial.</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500">
            Analizó {formatNum(data.analyzedRows)} combinaciones de los últimos {data.rangeDays} días. Las sugerencias requieren revisión antes de modificar la web.
          </p>
        </div>
        <div className="rounded-xl bg-violet-50 px-4 py-3 text-right">
          <p className="text-2xl font-black text-violet-700">{formatNum(data.highPriorityCount)}</p>
          <p className="text-xs text-violet-600">prioridad alta</p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {data.opportunities.map((item) => {
          const priorityClass = item.priority === "alta"
            ? "bg-rose-50 text-rose-700"
            : item.priority === "media"
              ? "bg-amber-50 text-amber-700"
              : "bg-gray-100 text-gray-600";
          return (
            <article key={`${item.page}-${item.query}`} className="rounded-xl border border-gray-100 bg-gray-50/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${priorityClass}`}>{item.priority}</span>
                <span className="rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-bold text-violet-700">puntaje {item.score}</span>
                <Link href={item.page} className="min-w-0 truncate text-xs font-semibold text-gray-500 hover:text-violet-700" title={item.page}>{item.page}</Link>
              </div>
              <p className="mt-2 text-sm font-bold text-gray-900">“{item.query}”</p>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500">
                <span><strong className="text-gray-800">{formatNum(item.impressions)}</strong> impresiones</span>
                <span><strong className="text-gray-800">{formatNum(item.clicks)}</strong> clics</span>
                <span>CTR <strong className="text-gray-800">{formatCtr(item.ctr)}</strong></span>
                <span>posición <strong className="text-gray-800">{formatPos(item.position)}</strong></span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-gray-700"><strong>Recomendación:</strong> {item.recommendation}</p>
            </article>
          );
        })}
        {data.opportunities.length === 0 && (
          <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">No hay oportunidades críticas con suficiente información en este período.</p>
        )}
      </div>
      <p className="mt-4 text-[11px] text-gray-400">Ejecución automática: lunes 09:00 de Argentina · el horario puede variar según el plan de Vercel.</p>
    </section>
  );
}

// Tarjeta que se muestra cuando aún no hay credenciales de GA4 configuradas.
function SetupCard() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
      <h2 className="text-base font-semibold">Falta conectar Google Analytics</h2>
      <p className="mt-2">
        El panel está listo, pero todavía no tiene las credenciales para leer tus datos. Una sola vez:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li>En <strong>Google Cloud Console</strong> (la misma cuenta de tu Analytics) habilitá la <em>“Google Analytics Data API”</em>.</li>
        <li>Creá una <strong>cuenta de servicio</strong> y descargá su <strong>clave JSON</strong>.</li>
        <li>En <strong>Google Analytics → Administrar → Acceso a la propiedad</strong>, agregá el email de esa cuenta (<code>…@….iam.gserviceaccount.com</code>) con rol <strong>Lector</strong>.</li>
        <li>Copiá el <strong>ID de propiedad</strong> numérico (Administrar → Configuración de la propiedad; es un número, no el código <code>G-XXXX</code>).</li>
        <li>Pegá en <code>.env.local</code> (y en Vercel) las variables <code>GA_PROPERTY_ID</code>, <code>GA_CLIENT_EMAIL</code> y <code>GA_PRIVATE_KEY</code> tomadas del JSON.</li>
      </ol>
      <p className="mt-3">Cuando estén cargadas, recargá esta página y verás las visitas.</p>
    </div>
  );
}

// Tarjeta de error si la API responde mal.
function ErrorCard({ message }) {
  const cuotaAgotada = /RESOURCE_EXHAUSTED|quota exceeded|quota exhausted/i.test(message);
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
      <h2 className="text-base font-semibold">No se pudieron leer los datos</h2>
      {cuotaAgotada ? (
        <p className="mt-2">
          Google Analytics alcanzó una cuota de consultas. Esperá un momento y recargá la página.
          Si vuelve a pasar, revisá si otros procesos están consultando la misma propiedad.
        </p>
      ) : (
        <p className="mt-2">
          Las credenciales están cargadas pero Google rechazó la consulta. Revisá que el{" "}
          <code>GA_PROPERTY_ID</code> sea el número correcto y que la cuenta de servicio tenga acceso
          de <strong>Lector</strong> a la propiedad.
        </p>
      )}
      <pre className="mt-3 overflow-x-auto rounded-lg bg-white/60 p-3 text-xs text-rose-800">{message}</pre>
    </div>
  );
}

export default async function AnalyticsPage({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const range = normalizeRange(sp?.range);

  const Header = (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Analítica de visitas</h1>
          <p className="text-xs text-gray-500">{user.email}</p>
        </div>
        <Link href="/admin" className="text-sm text-gray-600 hover:text-gray-900">
          ← Volver al panel
        </Link>
      </div>
    </header>
  );

  if (!isAnalyticsConfigured()) {
    return (
      <main className="min-h-screen bg-gray-50">
        {Header}
        <div className="mx-auto max-w-6xl px-4 py-10">
          <SetupCard />
        </div>
      </main>
    );
  }

  let overview;
  try {
    overview = await getAnalyticsOverview(range);
  } catch (err) {
    return (
      <main className="min-h-screen bg-gray-50">
        {Header}
        <div className="mx-auto max-w-6xl px-4 py-10">
          <ErrorCard message={String(err?.message || err)} />
        </div>
      </main>
    );
  }

  // Search Console: carga independiente y NO fatal. Si falla o no está
  // configurado, el panel de GA4 se muestra igual y la sección avisa qué pasó.
  const gscConfigured = isSearchConsoleConfigured();
  let gsc = null;
  let gscError = null;
  let seoRadar = null;
  let seoRadarError = null;
  if (gscConfigured) {
    const [gscResult, radarResult] = await Promise.allSettled([
      getSearchConsoleOverview(range),
      getSeoRadar(28),
    ]);
    if (gscResult.status === "fulfilled") gsc = gscResult.value;
    else gscError = String(gscResult.reason?.message || gscResult.reason);
    if (radarResult.status === "fulfilled") seoRadar = radarResult.value;
    else seoRadarError = String(radarResult.reason?.message || radarResult.reason);
  }

  const { kpis, series, topPages, channels, devices, conversions, tasadorFunnel, radarFunnel, homeIntents, whatsappSources } = overview;
  const causas = summarizeCauses(overview);
  const totalPageViews = topPages.reduce((acc, p) => acc + p.views, 0) || 1;
  // Total de contactos "fuertes" (todo menos suscripciones al newsletter).
  const totalContactos = conversions
    .filter((c) => c.event !== "newsletter_signup")
    .reduce((acc, c) => acc + c.count, 0);

  // Tasador: de las personas que vieron un valor, cuántas dejaron sus datos.
  const [vieronValor, dejaronDatos] = tasadorFunnel;
  const tasaTasador = vieronValor.people > 0
    ? `${Math.round((dejaronDatos.people / vieronValor.people) * 100)}%`
    : "—";

  return (
    <main className="min-h-screen bg-gray-50">
      {Header}
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {/* Selector de rango (server-side, sin JS) */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Comparando los últimos <strong>{range} días</strong> (hasta ayer) con los {range} previos.
          </p>
          <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 text-sm">
            {RANGOS.map((r) => (
              <Link
                key={r.dias}
                href={`/admin/analytics?range=${r.dias}`}
                className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  r.dias === range ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Explicación automática de causas */}
        <div className="rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50 to-pink-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">Qué pasó y por qué</p>
          <p className="mt-1 text-sm leading-relaxed text-gray-800">{causas}</p>
        </div>

        {/* Excluir el propio tráfico de este dispositivo */}
        <NoTrackToggle />

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <KpiCard label="Usuarios" value={formatNum(kpis.activeUsers.current)} pct={kpis.activeUsers.changePct} prev={formatNum(kpis.activeUsers.previous)} />
          <KpiCard label="Sesiones" value={formatNum(kpis.sessions.current)} pct={kpis.sessions.changePct} prev={formatNum(kpis.sessions.previous)} />
          <KpiCard label="Páginas vistas" value={formatNum(kpis.screenPageViews.current)} pct={kpis.screenPageViews.changePct} prev={formatNum(kpis.screenPageViews.previous)} />
          <KpiCard label="Duración media" value={formatDuration(kpis.avgSessionDuration.current)} pct={kpis.avgSessionDuration.changePct} prev={formatDuration(kpis.avgSessionDuration.previous)} />
          <KpiCard label="% Rebote" value={formatPct(kpis.bounceRate.current * 100)} pct={kpis.bounceRate.changePct} lowerIsBetter prev={formatPct(kpis.bounceRate.previous * 100)} />
        </div>

        {/* Conversiones / contactos: lo que de verdad importa para el negocio. */}
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-900">Contactos y conversiones</p>
              <p className="text-xs text-gray-400">Cuántas personas dieron el paso de contactarte</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black text-emerald-600">{formatNum(totalContactos)}</p>
              <p className="text-xs text-gray-400">contactos directos</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {conversions.map((c) => (
              <div key={c.event} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <p className="text-2xl font-black text-gray-900">{formatNum(c.count)}</p>
                <p className="mt-0.5 text-xs font-medium text-gray-600">{eventoES(c.event)}</p>
                <div className="mt-2"><Delta pct={c.changePct} /></div>
              </div>
            ))}
          </div>
        </div>

        {/* Tasador: responde si trae propietarios. Cuenta personas, no veces. */}
        <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
          <div className="mb-3">
            <p className="text-sm font-semibold text-gray-900">Tasador online</p>
            <p className="text-xs text-gray-400">Cuántas personas vieron el valor de una propiedad y cuántas dejaron sus datos</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { ...vieronValor, titulo: "Vieron un valor", detalle: `${formatNum(vieronValor.count)} tasaciones en total` },
              { ...dejaronDatos, titulo: "Dejaron sus datos", detalle: `${formatNum(dejaronDatos.count)} envíos en total` },
            ].map((item) => (
              <div key={item.event} className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
                <p className="text-2xl font-black text-gray-900">{formatNum(item.people)}</p>
                <p className="mt-0.5 text-xs font-medium text-gray-600">{item.titulo}</p>
                <p className="mt-0.5 text-xs text-gray-400">{item.detalle}</p>
                <div className="mt-2"><Delta pct={item.changePct} /></div>
              </div>
            ))}
            <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
              <p className="text-2xl font-black text-gray-900">{tasaTasador}</p>
              <p className="mt-0.5 text-xs font-medium text-gray-600">De quienes vieron un valor, dejaron sus datos</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-400">
            Google no ve a quienes usan bloqueadores, así que puede haber más. Los contactos, con nombre y teléfono, están en{" "}
            <Link href="/admin/consultas" className="underline hover:text-gray-600">Consultas</Link>.
          </p>
        </div>

        {/* Contenido que genera conversaciones por WhatsApp. */}
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <div className="mb-3">
            <p className="text-sm font-semibold text-gray-900">Qué páginas generan WhatsApp</p>
            <p className="text-xs text-gray-400">Origen de los clics para identificar qué contenido convierte mejor</p>
          </div>
          <div className="space-y-2">
            {whatsappSources.map((source) => (
              <div key={source.path} className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-gray-700" title={source.path}>{source.path}</span>
                <span className="font-black tabular-nums text-emerald-600">{formatNum(source.count)}</span>
                <span className="w-16 text-right"><Delta pct={source.changePct} /></span>
              </div>
            ))}
            {whatsappSources.length === 0 && (
              <p className="text-sm text-gray-400">Todavía no hay clics registrados en este período.</p>
            )}
          </div>
        </div>

        {/* Intereses elegidos en la entrada guiada de la página de inicio. */}
        <div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
          <div className="mb-3">
            <p className="text-sm font-semibold text-gray-900">Qué busca la gente desde el inicio</p>
            <p className="text-xs text-gray-400">Elecciones realizadas en la nueva entrada guiada</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {homeIntents.map((item) => (
              <div key={item.event} className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
                <p className="text-2xl font-black text-gray-900">{formatNum(item.count)}</p>
                <p className="mt-0.5 text-xs font-medium text-gray-600">{eventoES(item.event)}</p>
                <div className="mt-2"><Delta pct={item.changePct} /></div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-400">
            Estas elecciones muestran la intención inicial; no se cuentan como contactos hasta que la persona consulta o completa un formulario.
          </p>
        </div>

        {/* Embudo específico de Radar SMA. Se separa de los contactos comerciales
            para no contar una vista o un inicio como si fuera un lead. */}
        <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm">
          <div className="mb-3">
            <p className="text-sm font-semibold text-gray-900">Embudo de Radar SMA</p>
            <p className="text-xs text-gray-400">Cuántas personas lo ven, empiezan y completan la suscripción</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {radarFunnel.map((c) => (
              <div key={c.event} className="rounded-xl border border-rose-100 bg-rose-50/50 p-4">
                <p className="text-2xl font-black text-gray-900">{formatNum(c.count)}</p>
                <p className="mt-0.5 text-xs font-medium text-gray-600">{eventoES(c.event)}</p>
                <div className="mt-2"><Delta pct={c.changePct} /></div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-400">
            La tasa vista → suscripción será representativa después de acumular al menos 200 vistas del Radar.
          </p>
        </div>

        {/* Visibilidad en Google (Search Console) */}
        <SearchConsoleSection data={gsc} error={gscError} configured={gscConfigured} />

        {/* Priorización automática: solo recomienda, nunca modifica contenido. */}
        <SeoRadarSection data={seoRadar} error={seoRadarError} configured={gscConfigured} />

        {/* Gráfico de tendencia */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-gray-900">Usuarios por día</p>
          <TrendChart data={series} />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Top páginas */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="mb-3 text-sm font-semibold text-gray-900">Páginas más visitadas</p>
            <div className="space-y-2">
              {topPages.map((p) => (
                <div key={p.path} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate text-gray-700" title={p.path}>{p.path}</span>
                  <span className="tabular-nums text-gray-900">{formatNum(p.views)}</span>
                  <span className="w-16 text-right"><Delta pct={p.changePct} /></span>
                </div>
              ))}
              {topPages.length === 0 && <p className="text-sm text-gray-400">Sin datos.</p>}
            </div>
          </div>

          {/* Canales de tráfico */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="mb-1 text-sm font-semibold text-gray-900">De dónde llegan</p>
            <p className="mb-3 text-xs text-gray-400">Canal de adquisición (sesiones)</p>
            <div className="space-y-2">
              {channels.map((c) => (
                <div key={c.channel} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate capitalize text-gray-700">{canalES(c.channel)}</span>
                  <span className="tabular-nums text-gray-900">{formatNum(c.sessions)}</span>
                  <span className="w-16 text-right"><Delta pct={c.changePct} /></span>
                </div>
              ))}
              {channels.length === 0 && <p className="text-sm text-gray-400">Sin datos.</p>}
            </div>
          </div>
        </div>

        {/* Dispositivos */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-gray-900">Dispositivos</p>
          <div className="flex flex-wrap gap-6">
            {devices.map((d) => (
              <div key={d.device}>
                <p className="text-2xl font-black text-gray-900">{formatNum(d.users)}</p>
                <p className="text-xs text-gray-500">{dispositivoES(d.device)}</p>
              </div>
            ))}
            {devices.length === 0 && <p className="text-sm text-gray-400">Sin datos.</p>}
          </div>
        </div>

        <p className="text-center text-xs text-gray-400">
          Datos de Google Analytics 4 · actualizado {new Date(overview.updatedAt).toLocaleString("es-AR")}
        </p>
      </div>
    </main>
  );
}
