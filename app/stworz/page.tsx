import { Suspense } from "react"
import type { Metadata } from "next"
import { Quiz } from "@/components/quiz"

export const metadata: Metadata = { title: "Stwórz piosenkę – Bambi Song", robots: { index: false, follow: true } }

export default function Page() {
  return (
    <Suspense fallback={<div className="page" />}>
      <Quiz />
    </Suspense>
  )
}
