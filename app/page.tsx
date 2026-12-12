import type { Metadata } from "next"
import { Home } from "@/components/home"
import { homeJsonLd } from "@/lib/seo"

export const metadata: Metadata = { alternates: { canonical: "/" } }

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd()).replace(/</g, "\\u003c") }} />
      <Home />
    </>
  )
}
