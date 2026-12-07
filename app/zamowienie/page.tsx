import type { Metadata } from "next"
import { Order } from "@/components/order"

export const metadata: Metadata = { title: "Zamówienie – Bambi Song" }

export default function Page() {
  return <Order />
}
