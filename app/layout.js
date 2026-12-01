import "./globals.css";
import { Figtree } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ClientShell from "@/components/ClientShell";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import MetaPixel from "@/components/MetaPixel";
import LuciaProvider from "@/components/LuciaProvider";
import {
  SITE_URL,
  PHONE_DISPLAY,
  CONTACT_EMAIL,
  DEFAULT_OG_IMAGE,
  GOOGLE_SITE_VERIFICATION, BING_SITE_VERIFICATION,
  canonicalUrl,
} from "@/config";

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Catalán Propiedades | Inmobiliaria en San Martín de los Andes",
    template: "%s | Catalán Propiedades",
  },
  description:
    "Asesoría inmobiliaria en San Martín de los Andes, Patagonia. Venta de propiedades, alquileres permanentes e inversiones con datos reales del mercado local. +10 años de experiencia.",
  applicationName: "Catalán Propiedades",
  authors: [{ name: "Milton Catalán", url: `${SITE_URL}/nosotros/` }],
  creator: "Milton Catalán",
  publisher: "Catalán Propiedades",
  keywords: [
    "inmobiliaria San Martín de los Andes",
    "propiedades San Martín de los Andes",
    "casas en venta San Martín de los Andes",
    "alquiler permanente San Martín de los Andes",
    "inversión inmobiliaria Patagonia",
    "precio m2 San Martín de los Andes",
    "tasación propiedades Neuquén",
    "Catalán Propiedades",
    "Milton Catalán",
  ],
  category: "real estate",
  // Sin `alternates` acá: los metadatos del layout raíz los heredan todas las
  // páginas que no los pisen, así que un canónico a "/" en este nivel marcaba
  // como duplicadas de la home a las páginas que no declaran el suyo. Cada
  // página define su propio canónico (la home incluida, en app/page.js).
  openGraph: {
    siteName: "Catalán Propiedades",
    locale: "es_AR",
    type: "website",
    url: canonicalUrl("/"),
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "San Martín de los Andes — Catalán Propiedades",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Catalán Propiedades | Inmobiliaria en San Martín de los Andes",
    description:
      "Venta, alquiler e inversión inmobiliaria en San Martín de los Andes, Patagonia. Datos reales, criterio financiero y +10 años de experiencia.",
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  formatDetection: {
    telephone: true,
    email: true,
    address: false,
  },
  verification: {
    google: GOOGLE_SITE_VERIFICATION,
    // Bing no tiene campo propio en Next: va como meta suelto. `other` omite
    // las claves undefined, así que sin la variable no se renderiza nada.
    other: BING_SITE_VERIFICATION ? { "msvalidate.01": BING_SITE_VERIFICATION } : undefined,
  },
  icons: {
    icon: [{ url: "/favicon.svg?v=catalan-brand-v3", type: "image/svg+xml" }],
    shortcut: "/favicon.svg?v=catalan-brand-v3",
    apple: "/icon.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e11d48",
  colorScheme: "light",
};

const realEstateAgentJsonLd = {
  "@context": "https://schema.org",
  "@type": "RealEstateAgent",
  "@id": `${SITE_URL}/#organization`,
  name: "Catalán Propiedades",
  description:
    "Asesoría inmobiliaria en San Martín de los Andes, Patagonia Argentina. Venta, alquiler permanente e inversiones.",
  url: canonicalUrl("/"),
  logo: `${SITE_URL}/logo-catalan.png`,
  image: DEFAULT_OG_IMAGE,
  telephone: PHONE_DISPLAY,
  email: CONTACT_EMAIL,
  priceRange: "$$",
  sameAs: [
    "https://www.instagram.com/catalan_propiedades/",
    "https://www.facebook.com/profile.php?id=100077645447671",
  ],
  areaServed: [
    { "@type": "City", name: "San Martín de los Andes" },
    { "@type": "City", name: "Junín de los Andes" },
    { "@type": "Place", name: "Cerro Chapelco" },
  ],
  address: {
    "@type": "PostalAddress",
    addressLocality: "San Martín de los Andes",
    addressRegion: "Neuquén",
    addressCountry: "AR",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: -40.1576,
    longitude: -71.3533,
  },
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    opens: "09:00",
    closes: "19:00",
  },
  founder: { "@type": "Person", name: "Milton Catalán", url: canonicalUrl("/nosotros") },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: canonicalUrl("/"),
  name: "Catalán Propiedades",
  description:
    "Inmobiliaria en San Martín de los Andes. Venta, alquiler permanente e inversión inmobiliaria con datos reales del mercado patagónico.",
  inLanguage: "es-AR",
  publisher: { "@id": `${SITE_URL}/#organization` },
};

// Guard de Analytics: corre síncrono en el <head>, antes de que cargue gtag.js,
// para que la PRIMERA página vista ya respete la exclusión (entrar directo a
// /admin, o un dispositivo marcado con "no contarme"). Las navegaciones cliente
// posteriores las mantiene al día el componente GoogleAnalytics. Si cambiás esta
// lógica, replicala en components/GoogleAnalytics.jsx (shouldDisable).
const gaGuardScript = `(function(){
  try {
    var id = ${JSON.stringify(process.env.NEXT_PUBLIC_GA_ID || "G-BPWSKDWRBN")};
    if (!id) return;
    var admin = location.pathname.indexOf("/admin") === 0;
    var optout = false;
    try { optout = localStorage.getItem("cp-no-track") === "1"; } catch(e){}
    window["ga-disable-" + id] = admin || optout;
  } catch(e){}
})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="es-AR">
      <head>
        {/* Script inline común y no <Script strategy="beforeInteractive">: con
            Next 16 / React 19 ese componente vuelve a dibujar el <script> en el
            cliente y en desarrollo tira "Encountered a script tag while
            rendering React component". Inline en el <head> corre igual de
            síncrono, antes de gtag.js, que es lo único que este guard necesita. */}
        <script id="ga-guard" dangerouslySetInnerHTML={{ __html: gaGuardScript }} />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=catalan-brand-v3" id="favicon" />
        <link rel="shortcut icon" type="image/svg+xml" href="/favicon.svg?v=catalan-brand-v3" />
        {/* Acá NO va un <link rel="canonical">. Este layout envuelve todas las
            páginas, así que un canónico fijo salía en todas apuntando a la home
            y chocaba con el que cada página declara en su `alternates`. Google
            veía dos canónicos contradictorios, descartaba los dos y dejaba las
            páginas sin indexar (/tasacion, /inversiones, /terminos y
            /experiencia-barrio, comprobado en Search Console el 7-ago-2026).
            El canónico correcto lo emite Next desde el `alternates` de cada
            página; no hay que escribirlo a mano. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(realEstateAgentJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
      </head>
      <body className={`flex flex-col min-h-screen antialiased ${figtree.variable}`}>
        <Navbar />
        <LuciaProvider>
          <main className="flex-grow pt-[104px] pb-20 md:pt-[120px] md:pb-0">
            {children}
          </main>
          <Footer />
          <ClientShell />
        </LuciaProvider>
        <SpeedInsights />
        <Analytics />
        {/* Google Analytics: excluye /admin y los dispositivos con "no contarme". */}
        <GoogleAnalytics />
        {/* Meta Pixel: solo si NEXT_PUBLIC_META_PIXEL_ID está configurado. */}
        <MetaPixel />
      </body>
    </html>
  );
}
