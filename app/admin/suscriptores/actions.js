"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireUser } from "@/lib/auth";
import { deleteSubscriber } from "@/lib/suscriptores";
import { INTERESES, destinatarios, enviarASuscriptores, adjuntos } from "@/lib/emailSuscriptores";

export async function removeSubscriber(formData) {
  await requireUser();
  const id = Number(formData.get("id"));
  if (!id) return;
  await deleteSubscriber(id);
  revalidatePath("/admin/suscriptores");
}

// Correo libre a los suscriptores. Tres pasos, como el aviso de propiedad:
// "contar" (no manda nada), "prueba" (un correo a la dirección indicada) y
// "real" (a todos los elegidos; exige la confirmación). El envío real corre
// en after() y deja el resultado en Vercel → Logs ("[emailSuscriptores]").
export async function escribirASuscriptores(prevState, formData) {
  await requireUser();
  const modo = String(formData.get("modo") || "");
  const asunto = String(formData.get("asunto") || "").trim();
  const mensaje = String(formData.get("mensaje") || "").trim();
  const intereses = formData.getAll("interes").map(String).filter((i) => INTERESES.includes(i));

  if (intereses.length === 0) return { error: "Elegí al menos un grupo de suscriptores." };

  try {
    const lista = await destinatarios(intereses);
    if (modo === "contar") return { modo, total: lista.length };

    if (!asunto) return { error: "Falta el asunto.", total: lista.length };
    if (mensaje.length < 10) return { error: "El mensaje está vacío o es muy corto.", total: lista.length };
    if (/\[[^\]]*\]/.test(mensaje) || /\[[^\]]*\]/.test(asunto)) {
      return { error: "Quedó texto entre corchetes [ ] de la plantilla: completalo o borralo.", total: lista.length };
    }

    const propiedadIds = formData.getAll("propiedad").map(Number).filter(Number.isSafeInteger);
    const notaId = String(formData.get("nota") || "") || null;
    const { propiedades, nota } = await adjuntos({ propiedadIds, notaId });

    if (modo === "prueba") {
      const email = String(formData.get("emailPrueba") || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Escribí un correo válido para la prueba." };
      const r = await enviarASuscriptores({ asunto, mensaje, lista: [{ email, nombre: null }], propiedades, nota });
      return { modo, total: lista.length, emailPrueba: email, ...r };
    }

    if (modo === "real") {
      if (formData.get("confirmo") !== "on") return { error: "Tildá la confirmación antes de mandar a todos." };
      if (lista.length === 0) return { error: "No hay suscriptores en esos grupos." };
      after(async () => {
        try {
          await enviarASuscriptores({ asunto, mensaje, lista, propiedades, nota });
        } catch (e) {
          console.error("[emailSuscriptores] falló el envío:", e);
        }
      });
      return { modo, total: lista.length, enCurso: true };
    }
    return { error: "Acción desconocida." };
  } catch (e) {
    return { error: e.message };
  }
}
