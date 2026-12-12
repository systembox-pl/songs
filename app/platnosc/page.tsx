import type { Metadata } from "next"
import { Payment } from "@/components/payment"

export const metadata: Metadata = { title: "Płatność – Bambi Song", robots: { index: false, follow: false } }

export default function Page() {
  return <Payment />
}
