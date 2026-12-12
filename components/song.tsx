"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IMG } from "@/lib/content";
import { Footer } from "./ui";

const EXTRA_LABEL: Record<string, string> = {
  version2: "Druga wersja muzyczna",
  poster: "Plakat piosenki",
  card: "Karta prezentowa z kodem QR",
  lyrics: "Tekst piosenki do druku",
};

const fmt = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function SongPage({
  code,
  forD,
  fromD,
  blocks,
  extras = [],
}: {
  code: string;
  forD: string;
  fromD: string;
  blocks: { label: string; lines: string[] }[];
  extras?: { kind: string; ext: string }[];
}) {
  const src = `/api/piosenka/${code}`;
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const on = () => setPlaying(!a.paused);
    const time = () => setT(a.currentTime);
    const meta = () => setDur(a.duration || 0);
    a.addEventListener("play", on);
    a.addEventListener("pause", on);
    a.addEventListener("ended", on);
    a.addEventListener("timeupdate", time);
    a.addEventListener("loadedmetadata", meta);
    return () => {
      a.removeEventListener("play", on);
      a.removeEventListener("pause", on);
      a.removeEventListener("ended", on);
      a.removeEventListener("timeupdate", time);
      a.removeEventListener("loadedmetadata", meta);
    };
  }, []);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => null);
    else a.pause();
  };

  const share = async () => {
    const url = window.location.href;
    const title = `Piosenka dla ${forD}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `${title} – posłuchaj!`, url });
        return;
      }
    } catch {
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="page" style={{ background: "var(--bg)" }}>
      <section
        style={{
          padding: "16px 24px 28px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          textAlign: "center",
        }}
      >
        <Link
          href="/"
          className="logo"
          style={{
            alignSelf: "flex-start",
            color: "var(--ink)",
            textDecoration: "none",
          }}
        >
          Bambi Song
        </Link>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            marginTop: 4,
          }}
        >
          <h1 className="h1" style={{ fontSize: 32 }}>
            Piosenka dla {forD}
          </h1>
          {fromD && (
            <p
              className="head"
              style={{ margin: 0, fontSize: 20, color: "var(--btn)" }}
            >
              od {fromD} ❤
            </p>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={IMG.hero}
          alt=""
          width={220}
          height={202}
          style={{ width: 220, height: "auto" }}
        />
        <audio ref={audio} src={src} preload="metadata" />
        <div
          className="card"
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 14,
            boxShadow: "0 4px 18px rgba(30,33,64,0.10)",
          }}
        >
          <button
            onClick={toggle}
            aria-label={playing ? "Pauza" : "Odtwórz"}
            style={{
              flex: "none",
              width: 60,
              height: 60,
              borderRadius: "50%",
              border: 0,
              background: "var(--btn)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {playing ? (
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
              </svg>
            )}
          </button>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <input
              type="range"
              min={0}
              max={dur || 0}
              step={0.1}
              value={t}
              aria-label="Przewiń piosenkę"
              onChange={(e) => {
                const a = audio.current;
                if (a) a.currentTime = Number(e.target.value);
                setT(Number(e.target.value));
              }}
              style={{ width: "100%", accentColor: "var(--btn)" }}
            />
            <div
              className="muted"
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 13,
              }}
            >
              <span>{fmt(t)}</span>
              <span>{dur ? fmt(dur) : "–:––"}</span>
            </div>
          </div>
        </div>
        <div style={{ width: "100%", display: "flex", gap: 10 }}>
          <a
            href={`${src}?pobierz=1`}
            className="btn-outline"
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              textDecoration: "none",
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 4v12M6 11l6 6 6-6M5 20h14" />
            </svg>
            Pobierz MP3
          </a>
          <button
            onClick={share}
            className="btn-outline"
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v13M7 8l5-5 5 5M5 14v5h14v-5" />
            </svg>
            {copied ? "Link skopiowany" : "Udostępnij"}
          </button>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>
          Zapisz plik MP3 u siebie – link działa co najmniej 12 miesięcy.
        </p>
      </section>

      {extras.length > 0 && (
        <section style={{ padding: "0 24px 24px", display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="h2" style={{ fontSize: 22, textAlign: "center" }}>Twoje dodatki</h2>
          {extras.map((x) => {
            const href = `${src}?plik=${x.kind}`;
            const label = EXTRA_LABEL[x.kind] ?? x.kind;
            return (
              <div key={x.kind} className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                <b style={{ fontSize: 16 }}>{label}</b>
                {x.kind === "version2" && <audio controls preload="none" src={href} style={{ width: "100%" }} />}
                <div style={{ display: "flex", gap: 8 }}>
                  {x.ext !== "mp3" && (
                    <a href={href} target="_blank" rel="noreferrer" className="btn-outline" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      Zobacz
                    </a>
                  )}
                  <a href={`${href}&pobierz=1`} className="btn-outline" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    Pobierz {x.ext.toUpperCase()}
                  </a>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {blocks.length > 0 && (
        <section
          style={{
            padding: "0 24px 24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
          }}
        >
          <button
            onClick={() => setShowLyrics(!showLyrics)}
            aria-expanded={showLyrics}
            className="head"
            style={{
              minHeight: 44,
              border: 0,
              background: "transparent",
              color: "var(--ink)",
              fontSize: 18,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {showLyrics ? "Ukryj tekst" : "Pokaż tekst"}
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{ transform: showLyrics ? "rotate(180deg)" : "none" }}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          {showLyrics && (
            <div
              className="card"
              style={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              {blocks.map((b, i) => (
                <div key={i}>
                  {b.label && (
                    <div
                      className="muted head"
                      style={{
                        fontSize: 13,
                        textTransform: "uppercase",
                        letterSpacing: 0.5,
                        marginBottom: 4,
                      }}
                    >
                      {b.label}
                    </div>
                  )}
                  {b.lines.map((l, j) => (
                    <div
                      key={j}
                      style={{
                        fontSize: 16.5,
                        lineHeight: 1.5,
                        textWrap: "pretty",
                      }}
                    >
                      {l}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section style={{ padding: "8px 24px 32px" }}>
        <div
          className="card"
          style={{
            background: "var(--cream)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
            textAlign: "center",
          }}
        >
          <div className="head" style={{ fontSize: 20 }}>
            Podaruj taką piosenkę komuś jeszcze
          </div>
          <div style={{ fontSize: 15 }}>
            Z imieniem dziecka i Twoimi słowami – zwykle gotowa w 2 h.
          </div>
          <Link
            href="/stworz?krok=1"
            className="btn"
            style={{ borderRadius: 999, textDecoration: "none" }}
          >
            Stwórz piosenkę
          </Link>
        </div>
      </section>
      <Footer compact />
    </div>
  );
}
