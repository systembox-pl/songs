import type { MetadataRoute } from "next"
import { INDEXED, SITE } from "@/lib/seo"

export default function sitemap(): MetadataRoute.Sitemap {
  return INDEXED.map((p) => ({ url: `${SITE}${p}`, changeFrequency: "weekly", priority: p === "/" ? 1 : 0.6 }))
}
