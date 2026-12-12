// Endpoint público de alta de suscriptores ("sé el primero en enterarte").
// A diferencia de /api/consultas (fire-and-forget), acá SÍ devolvemos el
// resultado para que el formulario muestre confirmación o error al instante.
import { NextResponse, after } from "next/server";
import { insertSubscriber, subscriberExists } from "@/lib/suscriptores";
import { sendWelcomeEmail } from "@/lib/emailBienvenida";
import { rateLimit, getClientIp, clamp } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERESES = new Set(["comprar", "alquilar", "invertir", "mirar"]);
// Orígenes válidos del alta: el sitio propio, el tasador (tasador-sma),
// el test de perfil inversor de /inversiones y el asistente Lucía, que da de
// alta al visitante que dejó su email al pedir "avisame si entra algo".
//
// Desde el 10/12/2026 también se anota gente desde el listado cuando no hay lo
// que busca ("busqueda"), desde la ficha de una propiedad ("ficha") y desde la
// página de un barrio ("barrio"). Ver components/AvisameAlgoAsi.jsx.
// Desde el 11/12/2026, también al final del listado cuando sí hay resultados
// ("listado").
const SOURCES = new Set(["web", "tasador", "test-inversor", "chatbot", "busqueda", "listado", "ficha", "barrio"]);
// Los avisos de búsqueda/ficha/barrio no preguntan el interés: lo deduce la
// operación que se estaba mirando.
const INTERES_POR_OPERACION = { venta: "comprar", alquiler: "alquilar" };
// Validación de email simple y suficiente (formato básico).
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// "cabaña" entró con el asistente: es una de las cuatro opciones que ofrece
// el chat y una parte real del catálogo de San Martín.
const TIPOS = new Set(["casa", "departamento", "cabaña", "lote", "comercial"]);

function notasDeBusqueda(body) {
  const partes = [
    TIPOS.has(body.tipo) ? `Tipo: ${body.tipo}` : null,
    clamp(body.zona, 120) ? `Zona: ${clamp(body.zona, 120)}` : null,
    clamp(body.presupuesto, 120) ? `Presupuesto: ${clamp(body.presupuesto, 120)}` : null,
    clamp(body.dormitorios, 60) ? `Dormitorios: ${clamp(body.dormitorios, 60)}` : null,
    clamp(body.busqueda, 160) ? `Buscó: ${clamp(body.busqueda, 160)}` : null,
    clamp(body.whatsapp, 60) ? `WhatsApp: ${clamp(body.whatsapp, 60)}` : null,
  ].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}

export async function POST(request) {
  try {
    // Máx. 5 altas por minuto por IP. Además de frenar spam en la base,
    // evita que un bot dispare emails de bienvenida en masa (costo + reputación
    // del remitente). El formulario muestra el error normalmente.
    if (!rateLimit(`suscripcion:${getClientIp(request)}`, { limit: 5, windowMs: 60_000 })) {
      return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
    }

    const body = await request.json();

    // Campo trampa. Acá sí se mantiene el descarte silencioso, y es el único
    // formulario donde se justifica: un alta basura no solo ensucia la lista,
    // encima dispara un mail de bienvenida a una dirección inventada, y eso
    // castiga la reputación del remitente y termina mandando a spam los correos
    // que sí importan.
    //
    // El riesgo de equivocarse bajó mucho: el campo dejó de llamarse "website"
    // —que era lo que los gestores de contraseñas completaban solos— y ahora
    // lleva los atributos que cada gestor respeta para saltearlo. Ver
    // components/CampoTrampa.jsx.
    if (body.trampa) {
      console.warn("[/api/suscripcion] campo trampa completado; no se da de alta");
      return NextResponse.json({ ok: true });
    }

    const email = String(body.email || "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ ok: false, error: "email_invalido" }, { status: 400 });
    }

    const interes = INTERESES.has(body.interes)
      ? body.interes
      : INTERES_POR_OPERACION[body.operacion] ?? null;
    const notas = notasDeBusqueda(body);

    const source = SOURCES.has(body.source) ? body.source : "web";
    const yaExistia = await subscriberExists(email);
    await insertSubscriber({
      email,
      // Solo lo que vino: un alta desde la ficha no trae nombre ni interés y
      // no tiene que borrar los que la persona ya había dejado antes.
      ...(clamp(body.nombre, 200) ? { nombre: clamp(body.nombre, 200) } : {}),
      ...(interes ? { interes } : {}),
      source,
      ...(notas ? { notas } : {}),
      // Anotarse de nuevo a mano es pedir los avisos otra vez: si la persona
      // se había dado de baja, vuelve a estar activa.
      estado: "activo",
    });

    // Email de bienvenida solo para altas nuevas, enviado después de
    // responder para no demorar al formulario.
    if (!yaExistia) {
      after(() => sendWelcomeEmail({ email, interes, source, busqueda: notas }));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[/api/suscripcion] error al guardar suscriptor:", err);
    return NextResponse.json({ ok: false, error: "error_servidor" }, { status: 500 });
  }
}
