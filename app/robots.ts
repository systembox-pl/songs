import type { MetadataRoute } from "next"
import { SITE } from "@/lib/seo"

// Strony z danymi firmy, koszyk i linki klientów mają noindex w metadanych (robot musi je móc otworzyć, żeby to zobaczyć).
// Blokujemy tylko API i panel obsługi.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/obsluga/"] },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  }
}
