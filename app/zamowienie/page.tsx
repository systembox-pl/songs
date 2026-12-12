import type { Metadata } from "next"
import { Order } from "@/components/order"

export const metadata: Metadata = { title: "Zamówienie – Bambi Song", robots: { index: false, follow: true } }

export default function Page() {
  return <Order />
}
