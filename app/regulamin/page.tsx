import { Legal } from "@/components/legal"

export const metadata = { title: "Regulamin – Bambi Song", robots: { index: false, follow: false } }

export default function Page() {
  return <Legal file="regulamin.md" />
}
