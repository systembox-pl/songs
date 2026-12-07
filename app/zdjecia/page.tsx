import { Suspense } from "react"
import { Photos } from "@/components/photos"

export const metadata = { title: "Zdjęcia do teledysku – Bambi Song" }

export default function Page() {
  return (
    <Suspense fallback={<div className="page" />}>
      <Photos />
    </Suspense>
  )
}
