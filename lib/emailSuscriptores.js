// Correo libre a la lista de suscriptores, escrito por Milton desde
// /admin/suscriptores. SOLO servidor.
//
// Sale desde la misma casilla que el resto (GMAIL_USER), uno por persona —
// nunca con todos en "Para" o CC — y con las respuestas dirigidas a la casilla
// del negocio. Gmail permite unos 500 envíos por día desde una cuenta común.

import "server-only";
import nodemailer from "nodemailer";
import { SITE_URL, WA_URL, CONTACT_EMAIL } from "@/config";
import { getSubscribers } from "@/lib/suscriptores";
import { getProperties } from "@/lib/properties";
import { getPropertySlug } from "@/data/properties";
import { etiquetaPrecio } from "@/lib/emailNuevaPropiedad";
import { blogPosts } from "@/lib/blogPosts";
import { conUtm, encabezadosDeBaja, enlaceDeBaja } from "@/lib/bajaSuscripcion";
import { soloFotos } from "@/lib/photoImages";

const CAMPANIA = "correo-suscriptores";

const GMAIL_USER = process.env.GMAIL_USER || CONTACT_EMAIL;
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD;

const FUENTE =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const ROSA = "#e11d48";
const TINTA = "#111827";
const GRIS = "#6b7280";

// Valores del filtro. "sin" = suscriptores que no indicaron interés (altas
// por cuenta, Lucía, tasador).
export const INTERESES = ["comprar", "alquilar", "invertir", "mirar", "sin"];

function escapar(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// El mensaje se escribe como texto común: una línea en blanco separa párrafos
// y las direcciones web quedan como enlaces.
function textoAHtml(texto) {
  return String(texto)
    .trim()
    .split(/\n\s*\n/)
    .map((parrafo) => {
      const html = escapar(parrafo)
        .replace(/\n/g, "<br/>")
        .replace(
          /(https?:\/\/[^\s<]+)/g,
          `<a href="$1" style="color:${ROSA};font-weight:600;">$1</a>`
        );
      return `<p style="margin:0 0 18px;font-family:${FUENTE};font-size:16px;line-height:1.65;color:#374151;">${html}</p>`;
    })
    .join("\n");
}

function urlAbsoluta(src) {
  if (!src) return null;
  const t = String(src);
  if (/^https?:\/\//i.test(t)) return t;
  return `${SITE_URL}${t.startsWith("/") ? "" : "/"}${t}`;
}

// Hasta 4 fotos más de la propiedad, sin repetir la principal (11/12/2026).
// Salen de la galería (`images`, ya normalizada en lib/properties.js) o, si no
// hay, de image1..image4. Nunca videos: un correo no los reproduce.
const FOTOS_EXTRA = 4;
export function fotosExtra(p) {
  const principal = urlAbsoluta(p.image);
  const galeria = soloFotos(p.images).map((e) => e.url);
  const candidatas = galeria.length ? galeria : [p.image1, p.image2, p.image3, p.image4];
  const vistas = new Set(principal ? [principal] : []);
  const fotos = [];
  for (const src of candidatas) {
    const abs = urlAbsoluta(src);
    if (!abs || vistas.has(abs)) continue;
    vistas.add(abs);
    fotos.push(abs);
    if (fotos.length === FOTOS_EXTRA) break;
  }
  return fotos;
}

// Tira de fotos chicas debajo de la principal. Tabla, no flex ni grid: es lo
// único que Gmail y Outlook respetan igual.
function tiraDeFotos(fotos, url, titulo) {
  if (!fotos.length) return "";
  const ancho = Math.floor(100 / fotos.length);
  const celdas = fotos
    .map((src, i) => `<td width="${ancho}%" style="padding:${i === 0 ? "4px 2px 0 0" : i === fotos.length - 1 ? "4px 0 0 2px" : "4px 2px 0 2px"};"><a href="${url}"><img src="${src}" alt="${escapar(titulo)}" width="130" style="display:block;width:100%;max-width:130px;height:auto;border:0;" /></a></td>`)
    .join("");
  return `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${celdas}</tr></table></td></tr>`;
}

// Tarjeta de una propiedad: foto, tira de fotos, título, precio y botón.
function tarjetaPropiedad(p) {
  const url = conUtm(`${SITE_URL}/propiedades/${getPropertySlug(p)}/`, CAMPANIA);
  const foto = urlAbsoluta(p.image);
  const datos = [
    p.bedrooms ? `${p.bedrooms} ${Number(p.bedrooms) === 1 ? "dormitorio" : "dormitorios"}` : null,
    p.bathrooms ? `${p.bathrooms} ${Number(p.bathrooms) === 1 ? "baño" : "baños"}` : null,
    p.area ? `${p.area} m²` : null,
  ].filter(Boolean);
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid #e5e7eb;border-radius:12px;">
    ${foto ? `<tr><td><a href="${url}"><img src="${foto}" alt="${escapar(p.title || "")}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border-radius:12px 12px 0 0;border:0;" /></a></td></tr>` : ""}
    ${tiraDeFotos(fotosExtra(p), url, p.title || "")}
    <tr><td style="padding:16px 18px;">
      <p style="margin:0 0 6px;font-family:${FUENTE};font-size:17px;font-weight:700;color:${TINTA};">${escapar(p.title || "Propiedad")}</p>
      <p style="margin:0 0 4px;font-family:${FUENTE};font-size:20px;font-weight:700;color:${TINTA};">${escapar(etiquetaPrecio(p))}</p>
      ${datos.length ? `<p style="margin:0 0 12px;font-family:${FUENTE};font-size:14px;color:${GRIS};">${datos.join(" · ")}</p>` : ""}
      <a href="${url}" style="font-family:${FUENTE};font-size:15px;font-weight:600;color:${ROSA};text-decoration:none;">Ver la propiedad →</a>
    </td></tr>
  </table>`;
}

function tarjetaNota(post) {
  const url = conUtm(`${SITE_URL}/blog/${post.id}/`, CAMPANIA);
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;background:#f9fafb;border-radius:12px;">
    <tr><td style="padding:16px 18px;">
      <p style="margin:0 0 6px;font-family:${FUENTE};font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:${ROSA};">Del blog</p>
      <p style="margin:0 0 8px;font-family:${FUENTE};font-size:17px;font-weight:700;color:${TINTA};">${escapar(post.title)}</p>
      ${post.excerpt ? `<p style="margin:0 0 12px;font-family:${FUENTE};font-size:14px;line-height:1.6;color:${GRIS};">${escapar(post.excerpt)}</p>` : ""}
      <a href="${url}" style="font-family:${FUENTE};font-size:15px;font-weight:600;color:${ROSA};text-decoration:none;">Leer la nota →</a>
    </td></tr>
  </table>`;
}

// Resuelve lo elegido en el panel (ids) a filas reales del catálogo y del blog.
// Lo que no existe o ya no está disponible se descarta.
export async function adjuntos({ propiedadIds = [], notaId = null }) {
  let propiedades = [];
  if (propiedadIds.length) {
    const todas = await getProperties();
    const pedidas = new Set(propiedadIds.map(Number));
    propiedades = todas.filter(
      (p) => pedidas.has(Number(p.id)) && !p.vendida && !p.alquilada && !p.proximamente
    );
  }
  const nota = notaId ? blogPosts.find((b) => b.id === notaId) || null : null;
  return { propiedades, nota };
}

export function armarCorreo({ asunto, mensaje, nombre, email = null, propiedades = [], nota = null }) {
  const baja = email ? enlaceDeBaja(email) : null;
  const saludo = nombre ? `Hola ${escapar(nombre)},` : "Hola,";
  const extra = [...propiedades.map(tarjetaPropiedad), nota ? tarjetaNota(nota) : ""].join("");
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapar(asunto)}</title></head>
<body style="margin:0;padding:0;background:#f7f7f7;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f7;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-radius:16px;">
  <tr><td style="padding:32px 32px 8px;">
    <p style="margin:0 0 18px;font-family:${FUENTE};font-size:16px;line-height:1.65;color:${TINTA};">${saludo}</p>
    ${textoAHtml(mensaje)}
    ${extra ? `<div style="height:6px;"></div>${extra}` : ""}
  </td></tr>
  <tr><td style="padding:0 32px;"><div style="height:1px;background:#e5e7eb;"></div></td></tr>
  <tr><td style="padding:24px 32px 32px;">
    <p style="margin:0 0 6px;font-family:${FUENTE};font-size:16px;font-weight:700;color:${TINTA};">Milton Catalán</p>
    <p style="margin:0 0 12px;font-family:${FUENTE};font-size:14px;color:${GRIS};">Catalán Propiedades · San Martín de los Andes</p>
    <p style="margin:0;font-family:${FUENTE};font-size:15px;">
      <a href="${WA_URL}" style="color:${ROSA};text-decoration:none;font-weight:600;">WhatsApp</a>
      <span style="color:#d1d5db;"> · </span>
      <a href="${conUtm(`${SITE_URL}/`, CAMPANIA)}" style="color:${ROSA};text-decoration:none;font-weight:600;">catalanpropiedades.com.ar</a>
    </p>
  </td></tr>
</table>
<p style="margin:20px 0 0;font-family:${FUENTE};font-size:12px;line-height:1.6;color:#9ca3af;max-width:600px;">
  Recibís este correo porque te suscribiste a los avisos de catalanpropiedades.com.ar.<br/>
  ${baja ? `<a href="${baja}" style="color:#9ca3af;">Dejar de recibir estos correos</a>` : "Si no querés recibir más, respondé este correo con la palabra BAJA."}
</p>
</td></tr></table>
</body></html>`;
  const enlaces = [
    ...propiedades.map((p) => `${p.title} — ${etiquetaPrecio(p)}\n${SITE_URL}/propiedades/${getPropertySlug(p)}/`),
    ...(nota ? [`${nota.title}\n${SITE_URL}/blog/${nota.id}/`] : []),
  ].join("\n\n");
  const texto = `${nombre ? `Hola ${nombre},` : "Hola,"}\n\n${String(mensaje).trim()}${enlaces ? `\n\n${enlaces}` : ""}\n\nMilton Catalán\nCatalán Propiedades · San Martín de los Andes\n${SITE_URL}\n\n${baja ? `Para dejar de recibir estos correos: ${baja}` : "Si no querés recibir más, respondé este correo con la palabra BAJA."}`;
  return { html, texto };
}

// Suscriptores que coinciden con los intereses elegidos, sin bajas ni
// correos repetidos.
export async function destinatarios(intereses) {
  const elegidos = new Set(intereses);
  const filas = await getSubscribers();
  if (!Array.isArray(filas)) return [];
  const vistos = new Set();
  const lista = [];
  for (const s of filas) {
    if (!s?.email) continue;
    if (s.estado && s.estado !== "activo") continue;
    const clave = s.interes && INTERESES.includes(s.interes) ? s.interes : "sin";
    if (!elegidos.has(clave)) continue;
    const email = String(s.email).trim().toLowerCase();
    if (vistos.has(email)) continue;
    vistos.add(email);
    lista.push({ email, nombre: s.nombre || null });
  }
  return lista;
}

// Manda a una lista. Nunca lanza por un destinatario: cuenta los fallidos.
export async function enviarASuscriptores({ asunto, mensaje, lista, propiedades = [], nota = null }) {
  if (!GMAIL_APP_PASSWORD) {
    return { enviados: 0, fallidos: lista.length, error: "Falta GMAIL_APP_PASSWORD en Vercel." };
  }
  const transporter = nodemailer.createTransport({
    service: "gmail",
    pool: true,
    maxConnections: 2,
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
  });
  let enviados = 0;
  let fallidos = 0;
  for (const d of lista) {
    try {
      const { html, texto } = armarCorreo({ asunto, mensaje, nombre: d.nombre, email: d.email, propiedades, nota });
      await transporter.sendMail({
        from: `"Catalán Propiedades" <${GMAIL_USER}>`,
        replyTo: CONTACT_EMAIL,
        to: d.email,
        subject: asunto,
        html,
        text: texto,
        headers: encabezadosDeBaja(d.email),
      });
      enviados++;
    } catch (err) {
      fallidos++;
      console.error(`[emailSuscriptores] error enviando a ${d.email}:`, err?.message || err);
    }
  }
  transporter.close();
  console.log(`[emailSuscriptores] "${asunto}": ${enviados} enviados, ${fallidos} fallidos.`);
  return { enviados, fallidos };
}
