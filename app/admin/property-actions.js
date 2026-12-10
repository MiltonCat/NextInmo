"use server";

import { revalidatePath, updateTag } from "next/cache";
import { TAG_CATALOGO } from "@/lib/catalogoPublico";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireUser } from "@/lib/auth";
import { avisarPropiedad, destinatariosDelAviso } from "@/lib/emailNuevaPropiedad";
import { conPortadaDeFoto, normalizeImageEntry, soloFotos } from "@/lib/photoImages";
import {
  getNextIds,
  getPropertyByIdAdmin,
  insertProperty,
  updateProperty as dbUpdate,
  deleteProperty as dbDelete,
} from "@/lib/adminDb";

// --- helpers de parseo del formulario ---
function num(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}
function str(v) {
  const s = String(v ?? "").trim();
  return s === "" ? null : s;
}
function bool(v) {
  return v === "on" || v === "true" || v === true;
}
function featuresArr(v) {
  return String(v ?? "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function buildRowFromForm(formData) {
  const row = {
    title: str(formData.get("title")),
    type: str(formData.get("type")),
    operation: str(formData.get("operation")),
    location: str(formData.get("location")),
    // Barrio elegido a mano. `location` es texto libre y casi nunca lo nombra,
    // así que sin este campo la propiedad no aparece en su ficha de barrio ni
    // en el bloque de /precio-m2 (ver barrioDePropiedad en lib/barrios.js).
    barrio: str(formData.get("barrio")),
    price: num(formData.get("price")),
    bedrooms: num(formData.get("bedrooms")),
    bathrooms: num(formData.get("bathrooms")),
    area: num(formData.get("area")),
    description: str(formData.get("description")),
    features: featuresArr(formData.get("features")),
    roi: num(formData.get("roi")),
    lat: num(formData.get("lat")),
    lng: num(formData.get("lng")),
    precioAlquilerARS: num(formData.get("precioAlquilerARS")),
    disponibleDesde: str(formData.get("disponibleDesde")),
    mesesMinimos: num(formData.get("mesesMinimos")),
    condiciones: str(formData.get("condiciones")),
    vendida: bool(formData.get("vendida")),
    alquilada: bool(formData.get("alquilada")),
    reservada: bool(formData.get("reservada")),
    // Próximamente (02/12/2026): se muestra antes de publicarse, con «Avisame».
    // Necesita la columna de docs/sql/proximamente_2026-12.sql.
    proximamente: bool(formData.get("proximamente")),
  };

  row.modalidad = row.operation === "alquiler" ? "alquiler_permanente" : row.operation;

  // Galería. Ya no viaja ningún archivo por acá: ImagesManager sube fotos y
  // video al Storage desde el navegador y manda la galería final —ordenada, con
  // el ambiente de cada foto y el tipo de cada entrada— en un único campo de
  // texto.
  //
  //   [{"url": "https://…/recorrido.mp4", "category": null,     "kind": "video"},
  //    {"url": "https://…/cocina.jpg",    "category": "cocina", "kind": "image"}, …]
  //
  // `images[0]` es la portada y siempre es una foto (ver conPortadaDeFoto). Un
  // JSON roto no puede tumbar el alta: se toma como galería vacía y la
  // propiedad se guarda igual, sin fotos.
  row.images = conPortadaDeFoto(parseImagesJson(formData.get("images_json")));

  // Espejo de las primeras cinco FOTOS en las columnas históricas. Las
  // tarjetas, el SEO, el mapa, la exportación de ficha y el correo de aviso
  // siguen leyendo `image`/`image1..4`, y así no se enteran del cambio.
  //
  // El video se excluye a propósito: ninguno de esos consumidores sabe
  // reproducirlo. Una tarjeta con <img src="…mp4"> queda en blanco y el correo
  // de aviso llega con un recuadro roto, que es peor que llegar sin foto.
  //
  // Se escriben siempre, incluso en null, para que al borrar una foto no quede
  // una URL vieja colgada en la columna.
  const fotos = soloFotos(row.images);
  row.image = fotos[0]?.url ?? null;
  row.image1 = fotos[1]?.url ?? null;
  row.image2 = fotos[2]?.url ?? null;
  row.image3 = fotos[3]?.url ?? null;
  row.image4 = fotos[4]?.url ?? null;

  return row;
}

// Lee el campo `images_json` del formulario. Descarta entradas sin URL y
// normaliza la categoría ausente a null, para que en la base nunca quede una
// entrada a medio formar.
//
// El tipo se deduce de la extensión de la URL, no del `kind` que llegó del
// formulario: el navegador no es una fuente confiable y una entrada marcada
// como foto que en realidad es un mp4 terminaría de portada.
function parseImagesJson(raw) {
  let parsed;
  try {
    parsed = JSON.parse(String(raw ?? "") || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((img) => normalizeImageEntry({ url: str(img?.url), category: str(img?.category) }))
    .filter((img) => img?.url);
}

// Refresca las páginas públicas que muestran propiedades.
function revalidatePublic() {
  // Los listados públicos leen el catálogo cacheado (lib/catalogoPublico.js):
  // sin esto, un cambio del panel tardaría hasta 5 minutos en verse ahí.
  updateTag(TAG_CATALOGO);
  revalidatePath("/");
  revalidatePath("/propiedades");
  revalidatePath("/alquileres");
  revalidatePath("/favoritos");
  revalidatePath("/propiedades/[slug]", "page");
  revalidatePath("/admin");
}

// ¿Corresponde avisar por correo de esta propiedad recién cargada?
//
// Se exige que el aviso esté tildado, que haya barrio (sin él no hay con qué
// cruzar los favoritos) y que la propiedad esté efectivamente disponible.
// Devuelve el motivo cuando no corresponde, para dejarlo en el log: si Milton
// espera un correo y no llega, el log dice exactamente por qué.
function motivoParaNoAvisar(row, pidioAviso) {
  if (!pidioAviso) return "el aviso quedó destildado en el formulario";
  // Sin barrio igual se avisa: los suscriptores no dependen del barrio, solo
  // el grupo de favoritos queda vacío.
  if (row.proximamente) return "está marcada como próximamente";
  if (row.vendida) return "está marcada como vendida";
  if (row.alquilada) return "está marcada como alquilada";
  if (row.reservada) return "está marcada como reservada";
  return null;
}

export async function createProperty(prevState, formData) {
  await requireUser();
  let row;
  try {
    row = await buildRowFromForm(formData);
    if (!row.title) return { error: "El título es obligatorio." };
    const { nextId, nextSort } = await getNextIds();
    row.id = nextId;
    row.sort_order = nextSort;
    await insertProperty(row);
  } catch (e) {
    return { error: e.message };
  }

  // El aviso va DESPUÉS de que la propiedad quedó guardada, y fuera del camino
  // de la respuesta: mandar varios correos por SMTP tarda segundos y no puede
  // dejar a Milton mirando un formulario colgado. `after()` los manda una vez
  // que la página ya respondió.
  //
  // Un fallo acá nunca revierte el alta: la propiedad ya está publicada y eso
  // es lo que importa. El error queda en el log de Vercel.
  const motivo = motivoParaNoAvisar(row, bool(formData.get("avisarPorCorreo")));
  if (motivo) {
    console.log(`[alta de propiedad ${row.id}] sin aviso por correo: ${motivo}.`);
  } else {
    after(async () => {
      try {
        // Favoritos del barrio + suscriptores interesados en ese tipo de
        // operación (ver avisarPropiedad).
        const r = await avisarPropiedad(row);
        console.log(
          `[alta de propiedad ${row.id}] aviso: ${r.favoritos} por favoritos en "${r.barrio || "sin barrio"}", ` +
            `${r.suscriptores} suscriptores, ${r.enviados} enviados, ${r.fallidos} fallidos.`
        );
      } catch (e) {
        console.error(`[alta de propiedad ${row.id}] falló el aviso por correo:`, e);
      }
    });
  }

  revalidatePublic();
  redirect("/admin");
}

export async function editProperty(prevState, formData) {
  await requireUser();
  const id = num(formData.get("id"));
  if (!id) return { error: "Falta el identificador de la propiedad." };
  try {
    const row = await buildRowFromForm(formData);
    if (!row.title) return { error: "El título es obligatorio." };
    await dbUpdate(id, row);
  } catch (e) {
    return { error: e.message };
  }
  revalidatePublic();
  redirect("/admin");
}

export async function removeProperty(formData) {
  await requireUser();
  const id = num(formData.get("id"));
  if (!id) return;
  await dbDelete(id);
  revalidatePublic();
  redirect("/admin");
}


// Aviso por correo de una propiedad ya publicada, desde su ficha en el panel.
// Tres pasos, en este orden:
//   "contar"  → solo calcula a quién le llegaría; no manda nada.
//   "prueba"  → manda UN correo a la dirección que escribe Milton.
//   "real"    → manda a todos; exige tildar la confirmación.
// El envío real corre en after(): con varias decenas de correos la página no
// puede quedar colgada. El resultado final queda en Vercel → Logs
// ("[avisarPropiedad]").
export async function avisoPorCorreo(prevState, formData) {
  await requireUser();
  const id = num(formData.get("id"));
  const modo = str(formData.get("modo"));
  if (!id) return { error: "Falta el identificador de la propiedad." };

  let property;
  try {
    property = await getPropertyByIdAdmin(id);
  } catch (e) {
    return { error: `No se pudo leer la propiedad: ${e.message}` };
  }
  if (!property) return { error: "No existe esa propiedad." };
  if (property.vendida || property.alquilada || property.reservada) {
    return { error: "La propiedad figura como vendida, alquilada o reservada: no se avisa." };
  }

  try {
    if (modo === "contar") {
      const d = await destinatariosDelAviso(property);
      return { modo, barrio: d.barrio, favoritos: d.favoritos.length, suscriptores: d.suscriptores.length };
    }

    if (modo === "prueba") {
      const email = str(formData.get("emailPrueba"));
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        return { error: "Escribí un correo válido para la prueba." };
      }
      const r = await avisarPropiedad(property, { soloA: email });
      return { ...r, emailPrueba: email };
    }

    if (modo === "real") {
      if (!bool(formData.get("confirmo"))) {
        return { error: "Tildá la confirmación antes de mandar a todos." };
      }
      const d = await destinatariosDelAviso(property);
      after(async () => {
        try {
          await avisarPropiedad(property);
        } catch (e) {
          console.error(`[avisarPropiedad] propiedad ${id}: falló el envío`, e);
        }
      });
      return {
        modo: "real",
        enCurso: true,
        barrio: d.barrio,
        favoritos: d.favoritos.length,
        suscriptores: d.suscriptores.length,
      };
    }

    return { error: "Acción desconocida." };
  } catch (e) {
    return { error: e.message };
  }
}
