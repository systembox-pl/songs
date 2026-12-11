import { notFound } from "next/navigation"
import { SongPage } from "@/components/song"
import { getMeta, lyricBlocks } from "@/lib/songs"

export const dynamic = "force-dynamic"

type P = { params: Promise<{ code: string }> }

export async function generateMetadata({ params }: P) {
  const meta = await getMeta((await params).code)
  const title = meta ? `Piosenka dla ${meta.forD}${meta.fromD ? ` od ${meta.fromD}` : ""} – Bambi Song` : "Piosenka – Bambi Song"
  return {
    title,
    robots: { index: false, follow: false },
    openGraph: { title, description: "Posłuchaj piosenki stworzonej specjalnie z imieniem dziecka.", images: ["/img/hero-sluchawki.webp"] },
  }
}

export default async function Page({ params }: P) {
  const meta = await getMeta((await params).code)
  if (!meta) notFound()
  return <SongPage code={meta.code} forD={meta.forD} fromD={meta.fromD} blocks={lyricBlocks(meta.lyrics)} />
}
