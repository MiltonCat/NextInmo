// Página del enlace "Dejar de recibir estos correos" (ver lib/bajaSuscripcion.js).
//
// Abrir el enlace no da de baja a nadie: muestra un botón y la baja se hace
// recién cuando la persona lo toca (POST a /api/suscripcion/baja). Así un
// antispam que abre los enlaces para revisarlos no da de baja a nadie.
import Link from "next/link";
import { tokenValido } from "@/lib/bajaSuscripcion";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dejar de recibir correos",
  robots: { index: false, follow: false },
};

function Caja({ titulo, children }) {
  return (
    <main className="min-h-[70vh] bg-gray-50 px-4 py-20">
      <div className="mx-auto max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-black text-gray-900">{titulo}</h1>
        <div className="mt-4 space-y-4 text-sm leading-relaxed text-gray-600">{children}</div>
      </div>
    </main>
  );
}

export default async function BajaPage({ searchParams }) {
  const params = await searchParams;
  const email = typeof params?.e === "string" ? params.e : "";
  const token = typeof params?.t === "string" ? params.t : "";

  if (params?.listo) {
    return (
      <Caja titulo="Listo, no te escribimos más">
        <p>Te sacamos de la lista de avisos de Catalán Propiedades.</p>
        <p>
          Si cambiás de idea, podés volver a anotarte desde{" "}
          <Link href="/propiedades" className="font-semibold text-rose-600 hover:underline">las propiedades</Link>.
        </p>
      </Caja>
    );
  }

  if (params?.error) {
    return (
      <Caja titulo="No pudimos darte de baja">
        <p>Tuvimos un problema de nuestro lado. Respondé cualquiera de nuestros correos con la palabra BAJA y lo hacemos a mano.</p>
      </Caja>
    );
  }

  if (!tokenValido(email, token)) {
    return (
      <Caja titulo="Este enlace no es válido">
        <p>Puede que se haya cortado al copiarlo. Respondé cualquiera de nuestros correos con la palabra BAJA y te sacamos de la lista.</p>
      </Caja>
    );
  }

  return (
    <Caja titulo="¿Dejás de recibir nuestros correos?">
      <p>
        Vamos a dejar de escribirle a <strong className="text-gray-900">{email}</strong> con avisos de propiedades.
      </p>
      <form method="post" action="/api/suscripcion/baja/">
        <input type="hidden" name="e" value={email} />
        <input type="hidden" name="t" value={token} />
        <button
          type="submit"
          className="w-full rounded-xl bg-gray-900 px-6 py-3.5 font-semibold text-white transition-colors hover:bg-gray-700"
        >
          Sí, no quiero recibir más
        </button>
      </form>
      <Link href="/" className="inline-block font-semibold text-rose-600 hover:underline">Mejor no, volver al sitio</Link>
    </Caja>
  );
}
