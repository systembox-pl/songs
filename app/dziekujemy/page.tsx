import { Suspense } from "react"
import type { Metadata } from "next"
import { Thanks } from "@/components/thanks"

export const metadata: Metadata = { title: "Dziękujemy – Bambi Song" }

export default function Page() {
  return (
    <Suspense fallback={<div className="page" />}>
      <Thanks />
    </Suspense>
  )
}
