// Baja con un clic de la lista de correo (10/12/2026).
//
// Hasta ahora la única forma de darse de baja era responder "BAJA" y esperar
// a que Milton la marcara a mano. Con la lista creciendo sola desde las
// búsquedas y las fichas, eso deja de escalar: cada correo lleva ahora su
// propio enlace de baja.
//
// El enlace no necesita una columna nueva: lleva el correo y una firma HMAC
// hecha con un secreto del servidor. Nadie puede dar de baja a otra persona
// sin conocer el secreto, y la base no cambia.
//
// Secreto: BAJA_SECRET; si no está, se usa CRON_SECRET, que ya existe en
// Vercel. Si no hay ninguno, el enlace no se arma y el correo vuelve al
// "respondé BAJA" de siempre: nunca sale un enlace que no funcione.
//
// SOLO servidor.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "@/config";
import { rest } from "./supabaseRest";

const TABLA = "subscribers";

function secreto() {
  return process.env.BAJA_SECRET || process.env.CRON_SECRET || null;
}

export function normalizarEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function firma(email, clave) {
  return createHmac("sha256", clave).update(`baja:${normalizarEmail(email)}`).digest("hex").slice(0, 32);
}

// Enlace de baja de una dirección, o null si no hay secreto configurado.
export function enlaceDeBaja(email) {
  const clave = secreto();
  const limpio = normalizarEmail(email);
  if (!clave || !limpio) return null;
  return `${SITE_URL}/baja/?e=${encodeURIComponent(limpio)}&t=${firma(limpio, clave)}`;
}

// Encabezados para que Gmail y Apple Mail muestren su propio botón de baja
// (RFC 8058). El POST lo recibe app/api/suscripcion/baja.
export function encabezadosDeBaja(email) {
  const clave = secreto();
  const limpio = normalizarEmail(email);
  if (!clave || !limpio) return {};
  const url = `${SITE_URL}/api/suscripcion/baja/?e=${encodeURIComponent(limpio)}&t=${firma(limpio, clave)}`;
  return {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

export function tokenValido(email, token) {
  const clave = secreto();
  const limpio = normalizarEmail(email);
  if (!clave || !limpio || typeof token !== "string") return false;
  const esperado = Buffer.from(firma(limpio, clave));
  const recibido = Buffer.from(token);
  return esperado.length === recibido.length && timingSafeEqual(esperado, recibido);
}

// Marca la baja. Si la dirección no estaba en la lista (alguien que recibía
// avisos por favoritos de su cuenta), se la agrega ya dada de baja, para que
// los avisos por favoritos también la respeten.
export async function darDeBaja(email) {
  const limpio = normalizarEmail(email);
  const filas = await rest(`${TABLA}?email=eq.${encodeURIComponent(limpio)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ estado: "baja" }),
  });
  if (Array.isArray(filas) && filas.length) return;
  await rest(`${TABLA}?on_conflict=email`, {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates" },
    body: JSON.stringify({ email: limpio, source: "baja", estado: "baja" }),
  });
}

// Direcciones dadas de baja, para filtrar los avisos que no salen de la lista
// (los de favoritos, que se arman desde las cuentas).
export async function emailsDadosDeBaja() {
  const filas = await rest(`${TABLA}?select=email&estado=eq.baja`);
  return new Set((Array.isArray(filas) ? filas : []).map((f) => normalizarEmail(f.email)));
}

// Parámetros de campaña para los enlaces de los correos. Con esto GA4 y el
// origen de cada consulta (lib/origenVisita.js) muestran qué trajo el correo.
export function conUtm(url, campania) {
  if (!url || !String(url).startsWith(SITE_URL)) return url;
  const separador = url.includes("?") ? "&" : "?";
  return `${url}${separador}utm_source=email&utm_medium=email&utm_campaign=${encodeURIComponent(campania)}`;
}
