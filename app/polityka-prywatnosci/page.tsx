import { Legal } from "@/components/legal"

export const metadata = { title: "Polityka prywatności i cookies – Bambi Song", robots: { index: false, follow: false } }

export default function Page() {
  return <Legal file="polityka-prywatnosci.md" />
}
