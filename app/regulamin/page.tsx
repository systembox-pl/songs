import { Legal } from "@/components/legal"

export const metadata = { title: "Regulamin – Bambi Song", robots: { index: false, follow: true } }

export default function Page() {
  return <Legal file="regulamin.md" />
}
