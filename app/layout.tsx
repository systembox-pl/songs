import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Songs",
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f7f5f2", color: "#1c1b1a" }}>
        {children}
      </body>
    </html>
  )
}
