// Tabla de búsquedas del catálogo (01/12/2026). Es el dato de DEMANDA del
// sitio: qué busca la gente en «Empezá tu búsqueda», en los filtros del
// listado y en /alquileres, y cuántas propiedades DISPONIBLES encontró.
// Las filas con resultados = 0 son la demanda que no encuentra oferta: de ahí
// salen el «avisame cuando entre», el número real para captar propietarios y
// las ideas de contenido.
//
// NO guarda IP ni identidad. `visita_id` es un UUID al azar que vive en el
// sessionStorage de esa pestaña: agrupa las búsquedas de una misma visita y
// no identifica a nadie. El texto libre se guarda con los mails y teléfonos
// tapados (lib/busquedas.mjs).
//
// Correr ANTES de desplegar el código: si la tabla no existe, el registro
// falla en silencio (nunca rompe la página, pero no guarda nada).
//
// Uso: node scripts/setup-busquedas.mjs   (o pegar el SQL en el editor de Supabase)
import { Client } from "pg";
import { readFileSync } from "node:fs";

const raw = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
for (const line of raw.split("\n")) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
}

export const SQL = `
create table if not exists public.busquedas (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  origen          text not null check (origen in ('catalogo', 'alquileres')),
  operacion       text check (operacion in ('venta', 'alquiler')),
  tipo            text check (char_length(tipo) <= 40),
  texto           text check (char_length(texto) <= 200),
  precio_min      integer check (precio_min >= 0),
  precio_max      integer check (precio_max >= 0),
  dormitorios_min smallint check (dormitorios_min between 0 and 20),
  metros_min      integer check (metros_min >= 0),
  piscina         boolean,
  cochera         boolean,
  resultados      integer not null check (resultados >= 0),
  visita_id       uuid,
  page_path       text check (char_length(page_path) <= 240),
  interno         boolean not null default false
);

create index if not exists busquedas_created_at_idx
  on public.busquedas (created_at desc);
-- La consulta que más importa: lo que se buscó y no había.
create index if not exists busquedas_sin_resultados_idx
  on public.busquedas (created_at desc) where resultados = 0 and not interno;
create index if not exists busquedas_texto_idx
  on public.busquedas using gin (to_tsvector('spanish', coalesce(texto, '')));
alter table public.busquedas enable row level security;
`;

const client = new Client({
  host: "db.fukarishpopbtxtzhrrd.supabase.co",
  port: 5432,
  user: "postgres",
  password: process.env.CLAVE_BASE_DATOS,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query(SQL);
  await client.end();
  console.log("Tabla busquedas + índices + RLS listos");
} catch (error) {
  console.error("Error:", error.message);
  try { await client.end(); } catch {}
  process.exit(1);
}
