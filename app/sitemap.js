export const revalidate = 3600;
import { getPropertySlug } from "@/data/properties";
import { getProperties } from "@/lib/properties";
import { canonicalUrl } from "@/config";
import { blogPosts } from "@/lib/blogPosts";

export default async function sitemap() {
  const properties = await getProperties();
  const now = new Date();

  const staticRoutes = [
    { url: canonicalUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: canonicalUrl("/propiedades"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: canonicalUrl("/alquileres"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: canonicalUrl("/vender"), lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: canonicalUrl("/nosotros"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: canonicalUrl("/blog"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: canonicalUrl("/contacto"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: canonicalUrl("/terminos"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  // Los posts salen de `lib/blogPosts.js`, la misma lista que renderiza /blog.
  // Antes esta lista estaba duplicada acá y se desincronizó: tres posts
  // publicados nunca entraron al sitemap. Si agregás un post allá, entra solo.
  const blogRoutes = blogPosts.map((post) => ({
    url: canonicalUrl(`/blog/${post.id}`),
    lastModified: new Date(post.updated || post.dateTime),
    changeFrequency: "monthly",
    priority: post.sitemapPriority ?? 0.9,
  }));

  const tipoRoutes = ["casas", "departamentos", "cabanas", "lotes", "monoambientes", "ph"].map((tipo) => ({
    url: canonicalUrl(`/propiedades/${tipo}`),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Para evitar duplicados en el índice, sólo emitimos el slug descriptivo (canónico).
  // El ID numérico sigue existiendo como fallback de URLs viejas, pero su <link rel="canonical">
  // apunta al slug, así Google lo consolida sin necesidad de listarlo en el sitemap.
  const propertyRoutes = properties.filter((property) => !property.vendida && !property.noDisponible && property.status !== "no_disponible").map((property) => ({
    url: canonicalUrl(`/propiedades/${getPropertySlug(property)}`),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...blogRoutes, ...tipoRoutes, ...propertyRoutes];
}
