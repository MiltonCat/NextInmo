// Baja de la lista de correo (ver lib/bajaSuscripcion.js).
//
// Recibe dos tipos de POST:
//  - El botón "Cancelar suscripción" de Gmail o Apple Mail (RFC 8058): el
//    correo y la firma vienen en la URL y el cuerpo es
//    "List-Unsubscribe=One-Click". Se contesta 200 sin más.
//  - El botón de la página /baja: el correo y la firma vienen en el formulario,
//    y se vuelve a /baja con la confirmación.
//
// No hay GET a propósito: los filtros antispam de algunas empresas abren cada
// enlace de un correo para revisarlo, y una baja por GET daría de baja a gente
// que nunca la pidió.
import { NextResponse } from "next/server";
import { SITE_URL } from "@/config";
import { darDeBaja, tokenValido } from "@/lib/bajaSuscripcion";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!rateLimit(`baja:${getClientIp(request)}`, { limit: 20, windowMs: 60_000 })) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  const url = new URL(request.url);
  let email = url.searchParams.get("e");
  let token = url.searchParams.get("t");
  let desdeLaPagina = false;

  if (!email || !token) {
    try {
      const form = await request.formData();
      email = form.get("e");
      token = form.get("t");
      desdeLaPagina = true;
    } catch {
      // Cuerpo vacío o con otro formato: queda sin datos y cae en el 400.
    }
  }

  if (!tokenValido(String(email || ""), String(token || ""))) {
    return NextResponse.json({ ok: false, error: "enlace_invalido" }, { status: 400 });
  }

  try {
    await darDeBaja(String(email));
  } catch (err) {
    console.error("[/api/suscripcion/baja] no se pudo marcar la baja:", err);
    if (desdeLaPagina) return NextResponse.redirect(`${SITE_URL}/baja/?error=1`, 303);
    return NextResponse.json({ ok: false, error: "error_servidor" }, { status: 500 });
  }

  console.log("[/api/suscripcion/baja] baja registrada.");
  if (desdeLaPagina) return NextResponse.redirect(`${SITE_URL}/baja/?listo=1`, 303);
  return NextResponse.json({ ok: true });
}
