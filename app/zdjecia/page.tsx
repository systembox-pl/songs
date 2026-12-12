import { Suspense } from "react"
import { Photos } from "@/components/photos"

export const metadata = { title: "Zdjęcia do teledysku – Bambi Song", robots: { index: false, follow: false } }

export default function Page() {
  return (
    <Suspense fallback={<div className="page" />}>
      <Photos />
    </Suspense>
  )
}
