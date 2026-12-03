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

export function armarCorreo({ asunto, mensaje, nombre }) {
  const saludo = nombre ? `Hola ${escapar(nombre)},` : "Hola,";
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapar(asunto)}</title></head>
<body style="margin:0;padding:0;background:#f7f7f7;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f7;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-radius:16px;">
  <tr><td style="padding:32px 32px 8px;">
    <p style="margin:0 0 18px;font-family:${FUENTE};font-size:16px;line-height:1.65;color:${TINTA};">${saludo}</p>
    ${textoAHtml(mensaje)}
  </td></tr>
  <tr><td style="padding:0 32px;"><div style="height:1px;background:#e5e7eb;"></div></td></tr>
  <tr><td style="padding:24px 32px 32px;">
    <p style="margin:0 0 6px;font-family:${FUENTE};font-size:16px;font-weight:700;color:${TINTA};">Milton Catalán</p>
    <p style="margin:0 0 12px;font-family:${FUENTE};font-size:14px;color:${GRIS};">Catalán Propiedades · San Martín de los Andes</p>
    <p style="margin:0;font-family:${FUENTE};font-size:15px;">
      <a href="${WA_URL}" style="color:${ROSA};text-decoration:none;font-weight:600;">WhatsApp</a>
      <span style="color:#d1d5db;"> · </span>
      <a href="${SITE_URL}" style="color:${ROSA};text-decoration:none;font-weight:600;">catalanpropiedades.com.ar</a>
    </p>
  </td></tr>
</table>
<p style="margin:20px 0 0;font-family:${FUENTE};font-size:12px;line-height:1.6;color:#9ca3af;max-width:600px;">
  Recibís este correo porque te suscribiste a los avisos de catalanpropiedades.com.ar.<br/>
  Si no querés recibir más, respondé este correo con la palabra BAJA.
</p>
</td></tr></table>
</body></html>`;
  const texto = `${nombre ? `Hola ${nombre},` : "Hola,"}\n\n${String(mensaje).trim()}\n\nMilton Catalán\nCatalán Propiedades · San Martín de los Andes\n${SITE_URL}\n\nSi no querés recibir más, respondé este correo con la palabra BAJA.`;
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
export async function enviarASuscriptores({ asunto, mensaje, lista }) {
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
      const { html, texto } = armarCorreo({ asunto, mensaje, nombre: d.nombre });
      await transporter.sendMail({
        from: `"Catalán Propiedades" <${GMAIL_USER}>`,
        replyTo: CONTACT_EMAIL,
        to: d.email,
        subject: asunto,
        html,
        text: texto,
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
