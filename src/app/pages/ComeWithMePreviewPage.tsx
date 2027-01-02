import { useState, useEffect, useRef } from "react";
import { Link } from "react-router";
import { Play, Pause, Volume2, ExternalLink, Sparkles } from "lucide-react";
import { SiteHeader } from "../components/SiteHeader";
import { Footer } from "../components/Footer";

interface TarotTrack {
  num: string;
  title: string;
  arcana: string;
  city: string;
  cardSrc: string;
  audioSrc: string;
}

const TRACKS: TarotTrack[] = [
  {
    num: "00",
    title: "Beautiful",
    arcana: "0 · The Fool",
    city: "Santa Monica",
    cardSrc: "/cwm-preview/cards/01-beautiful.png",
    audioSrc: "/cwm-preview/audio/01-beautiful.mp3",
  },
  {
    num: "01",
    title: "One",
    arcana: "VI · The Lovers",
    city: "Las Vegas",
    cardSrc: "/cwm-preview/cards/02-one.png",
    audioSrc: "/cwm-preview/audio/02-one.mp3",
  },
  {
    num: "02",
    title: "Top of the World",
    arcana: "III · The Empress",
    city: "Düsseldorf",
    cardSrc: "/cwm-preview/cards/03-top-of-the-world.png",
    audioSrc: "/cwm-preview/audio/03-top-of-the-world.mp3",
  },
  {
    num: "03",
    title: "The Beast",
    arcana: "XIII · Death",
    city: "Nierstein",
    cardSrc: "/cwm-preview/cards/04-the-beast.png",
    audioSrc: "/cwm-preview/audio/04-the-beast.mp3",
  },
  {
    num: "04",
    title: "I Am",
    arcana: "XVIII · The Moon",
    city: "Frankfurt",
    cardSrc: "/cwm-preview/cards/05-i-am.png",
    audioSrc: "/cwm-preview/audio/05-i-am.mp3",
  },
  {
    num: "05",
    title: "Mirror",
    arcana: "Six of Swords",
    city: "Seoul",
    cardSrc: "/cwm-preview/cards/06-mirror.png",
    audioSrc: "/cwm-preview/audio/06-mirror.mp3",
  },
  {
    num: "06",
    title: "Dreams (Living in Love)",
    arcana: "Knight of Cups",
    city: "Tokyo",
    cardSrc: "/cwm-preview/cards/07-dreams.png",
    audioSrc: "/cwm-preview/audio/07-dreams.mp3",
  },
  {
    num: "07",
    title: "Born Again",
    arcana: "XII · The Hanged Man",
    city: "Lombok",
    cardSrc: "/cwm-preview/cards/08-born-again.png",
    audioSrc: "/cwm-preview/audio/08-born-again.mp3",
  },
  {
    num: "08",
    title: "Light of GOD",
    arcana: "XIX · The Sun",
    city: "Havana",
    cardSrc: "/cwm-preview/cards/09-light-of-god.png",
    audioSrc: "/cwm-preview/audio/09-light-of-god.mp3",
  },
  {
    num: "09",
    title: "Come With Me",
    arcana: "Ten of Cups",
    city: "Innerstars",
    cardSrc: "/cwm-preview/cards/10-come-with-me.png",
    audioSrc: "/cwm-preview/audio/10-come-with-me.mp3",
  },
];

const BANDCAMP_URL = "https://omegabone.bandcamp.com";

function Divider() {
  return (
    <div className="flex items-center justify-center gap-4 py-2">
      <div className="h-px w-16 bg-[#ef4444]/60" />
      <span style={{ color: "#ef4444", fontSize: "1.1rem" }}>✦</span>
      <div className="h-px w-16 bg-[#ef4444]/60" />
    </div>
  );
}

export function ComeWithMePreviewPage() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const cinzel = { fontFamily: "'Cinzel', serif" };
  const cinzelDec = { fontFamily: "'Cinzel Decorative', serif" };
  const garamond = { fontFamily: "'EB Garamond', serif" };

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      if (audio.duration && !Number.isNaN(audio.duration)) {
        setDuration(audio.duration);
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    const onEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
    };
  }, []);

  const handleCardClick = (index: number) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (activeIndex === index) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        audio.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    audio.pause();
    audio.src = TRACKS[index].audioSrc;
    audio.currentTime = 0;
    setActiveIndex(index);
    setProgress(0);
    setCurrentTime(0);
    audio.play().catch(() => {});
    setIsPlaying(true);
  };

  const formatTime = (sec: number) => {
    const s = Math.floor(sec);
    return `0:${s < 10 ? "0" : ""}${s}`;
  };

  const activeTrack = activeIndex !== null ? TRACKS[activeIndex] : null;

  return (
    <div style={{ background: "#0c0c0c", minHeight: "100vh", color: "#f0ead8", overflowX: "hidden" }}>
      <SiteHeader theme="cwm" />

      {/* ══ 1. HERO ═══════════════════════════════════════════════ */}
      <section
        style={{
          position: "relative",
          padding: "7rem 1.5rem 4rem",
          textAlign: "center",
          borderBottom: "1px solid rgba(239,68,68,0.18)",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E\")",
            opacity: 0.5,
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "320px",
            background: "radial-gradient(ellipse at top, #450a0a 0%, transparent 72%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ position: "relative", zIndex: 10, maxWidth: "880px", margin: "0 auto" }}>
          <h1 className="mb-3 flex justify-center">
            <span className="sr-only">Come With Me</span>
            <img
              src="/deck/cwm-title-cream-glow.png"
              alt="Come With Me"
              className="h-auto"
              style={{ width: "min(680px, 90vw)" }}
            />
          </h1>

          <p
            style={{
              ...cinzel,
              fontWeight: 700,
              color: "#ef4444",
              fontSize: "clamp(0.9rem, 2.2vw, 1.25rem)",
              letterSpacing: "0.28em",
              marginBottom: "1.5rem",
              textTransform: "uppercase",
            }}
          >
            A &nbsp;P O L Y P T Y C H
          </p>

          <Divider />

          <p
            style={{
              ...garamond,
              color: "#d6cfc0",
              fontSize: "clamp(1.15rem, 2.3vw, 1.45rem)",
              fontStyle: "italic",
              margin: "1.5rem auto 2.25rem",
            }}
          >
            One Story. Multiple Formats. Zero Compromises.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <a
              href={BANDCAMP_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                ...cinzel,
                background: "#ef4444",
                color: "#0c0c0c",
                fontWeight: 700,
                fontSize: "0.8rem",
                letterSpacing: "0.18em",
                padding: "0.95rem 2rem",
                borderRadius: "2px",
                textTransform: "uppercase",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.6rem",
                boxShadow: "0 0 30px rgba(239,68,68,0.35)",
              }}
            >
              Buy the Come With Me release <ExternalLink size={15} />
            </a>

            <Link
              to="/frequency"
              style={{
                ...cinzel,
                background: "transparent",
                color: "#f0ead8",
                border: "1px solid rgba(212,175,55,0.55)",
                fontWeight: 600,
                fontSize: "0.8rem",
                letterSpacing: "0.18em",
                padding: "0.95rem 2rem",
                borderRadius: "2px",
                textTransform: "uppercase",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.6rem",
              }}
            >
              <Sparkles size={15} color="#d4af37" /> Book Frequency Services
            </Link>
          </div>
        </div>
      </section>

      {/* ══ 2. INTERACTIVE TAROT ALBUM SPREAD (1-2-3-4 TRIANGLE) ══ */}
      <section
        style={{
          padding: "4.5rem 1.5rem 5rem",
          background:
            "radial-gradient(ellipse at center, rgba(135, 22, 22, 0.48) 0%, rgba(36, 10, 10, 0.88) 58%, #0c0c0c 100%)",
          borderBottom: "1px solid rgba(239,68,68,0.18)",
        }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <p
              style={{
                ...cinzel,
                color: "#ef4444",
                fontSize: "0.75rem",
                letterSpacing: "0.3em",
                textTransform: "uppercase",
                marginBottom: "0.5rem",
              }}
            >
              Tap Any Card For A 30-Second Sample
            </p>
            <h2
              style={{
                ...cinzel,
                fontSize: "clamp(1.75rem, 4vw, 2.75rem)",
                color: "#f0ead8",
              }}
            >
              The Harmonic Deck
            </h2>
          </div>

          {/* 1 - 2 - 3 - 4 Triangle Spread */}
          <div className="flex flex-col items-center gap-6">
            {[
              TRACKS.slice(0, 1),
              TRACKS.slice(1, 3),
              TRACKS.slice(3, 6),
              TRACKS.slice(6, 10),
            ].map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="flex flex-wrap justify-center gap-5 sm:gap-7 w-full"
              >
                {row.map((track) => {
                  const idx = TRACKS.findIndex((t) => t.num === track.num);
                  const isActive = activeIndex === idx;
                  const isThisPlaying = isActive && isPlaying;

                  return (
                    <button
                      key={track.num}
                      type="button"
                      onClick={() => handleCardClick(idx)}
                      aria-label={`${isThisPlaying ? "Pause" : "Play"} 30-second sample of ${track.title}`}
                      className="group relative flex flex-col items-center text-center focus:outline-none transition-transform duration-300 hover:-translate-y-2 hover:scale-105"
                      style={{
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                        width: "clamp(140px, 20vw, 210px)",
                      }}
                    >
                      {/* Soft radial glow behind the card so internal darks don't glow */}
                      <div
                        className="relative w-full flex items-center justify-center"
                        style={{
                          boxShadow: isThisPlaying
                            ? "0 0 36px 8px rgba(239,68,68,0.45)"
                            : "none",
                          borderRadius: "12px",
                          transition: "box-shadow 0.3s ease",
                        }}
                      >
                        <img
                          src={track.cardSrc}
                          alt={`${track.title} · ${track.arcana}`}
                          loading="lazy"
                          className="w-full h-auto object-contain select-none"
                          style={{ maxHeight: "290px" }}
                        />

                        <div
                          className="absolute bottom-2 right-2 flex items-center justify-center rounded-full transition-all duration-300 opacity-90 group-hover:opacity-100"
                          style={{
                            width: "32px",
                            height: "32px",
                            background: isThisPlaying ? "#ef4444" : "rgba(12,12,12,0.85)",
                            border: isThisPlaying
                              ? "1px solid #ef4444"
                              : "1px solid rgba(212,175,55,0.7)",
                            color: isThisPlaying ? "#0c0c0c" : "#f0ead8",
                          }}
                        >
                          {isThisPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                        </div>
                      </div>

                      <div className="mt-2 px-1">
                        <p
                          style={{
                            ...cinzel,
                            color: isThisPlaying ? "#ef4444" : "#d4af37",
                            fontSize: "0.62rem",
                            letterSpacing: "0.14em",
                            textTransform: "uppercase",
                          }}
                        >
                          {track.num}
                        </p>
                        <p
                          style={{
                            ...cinzel,
                            color: "#f0ead8",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            lineHeight: 1.2,
                          }}
                        >
                          {track.title}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ 3. THE STORY ══════════════════════════════════════════ */}
      <section style={{ padding: "5rem 1.5rem", textAlign: "center", borderTop: "1px solid rgba(239,68,68,0.14)" }}>
        <div className="max-w-3xl mx-auto">
          <p style={{ ...cinzel, color: "#ef4444", fontSize: "0.75rem", letterSpacing: "0.35em", textTransform: "uppercase", marginBottom: "2rem" }}>
            THE STORY
          </p>
          <div style={{ ...garamond, fontSize: "clamp(1.35rem, 3vw, 2rem)", lineHeight: 1.75, color: "#f0ead8" }}>
            <p>A woman.</p>
            <p>A foreign country.</p>
            <p>A husband who won’t let go.</p>
            <p>A legal system that won’t protect her.</p>
          </div>
          <p
            style={{
              ...cinzel,
              color: "#ef4444",
              fontSize: "clamp(2rem, 5vw, 3.25rem)",
              fontWeight: 700,
              margin: "1.75rem 0",
              letterSpacing: "0.06em",
            }}
          >
            SO SHE RUNS.
          </p>
          <Divider />
          <p style={{ ...garamond, color: "#d6cfc0", fontSize: "1.2rem", fontStyle: "italic", lineHeight: 1.75, marginTop: "1.5rem" }}>
            Come With Me is a four-album alchemical journey across the full spectrum of human endurance: Part I is the Loss, where the old world shatters; Part II is the Fight, where the spirit refuses to kneel; Part III is Transformation, where the shadow is transmuted into gold; and Part IV is Manifestation, where the sovereign self calls reality into form.
          </p>
        </div>
      </section>

      {/* ══ 4. THE MULTIPLE FORMATS ═══════════════════════════════ */}
      <section style={{ padding: "5rem 1.5rem", borderTop: "1px solid rgba(239,68,68,0.14)" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 style={{ ...cinzel, fontSize: "clamp(1.75rem, 4vw, 2.75rem)", color: "#f0ead8" }}>
              THE FLIGHT ACROSS MULTIPLE FORMATS
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div style={{ background: "#121010", border: "1px solid rgba(240,234,216,0.12)", borderRadius: "6px", padding: "2rem" }}>
              <h3 style={{ ...cinzel, color: "#ef4444", fontSize: "1.2rem", fontWeight: 700, marginBottom: "1rem" }}>THE ALBUMS</h3>
              <p style={{ ...garamond, color: "#c9c0ae", fontSize: "1.08rem", lineHeight: 1.65, marginBottom: "1.25rem" }}>
                40 original songs across 4 albums. Each one a chapter marker. Each one recorded raw in bedroom studios, late nights, no budget, and now being elevated to full professional standard.
              </p>
              <p style={{ ...garamond, color: "#ef4444", fontStyle: "italic", fontSize: "0.98rem" }}>The rawness is preserved in the DNA.</p>
            </div>

            <div style={{ background: "#121010", border: "1px solid rgba(240,234,216,0.12)", borderRadius: "6px", padding: "2rem" }}>
              <h3 style={{ ...cinzel, color: "#ef4444", fontSize: "1.2rem", fontWeight: 700, marginBottom: "1rem" }}>THE NOVEL</h3>
              <p style={{ ...garamond, color: "#c9c0ae", fontSize: "1.08rem", lineHeight: 1.65, marginBottom: "1.25rem" }}>
                A hardback novel that carries the full weight of the journey: every border crossed, every door that closed, every silence that stretched too long.
              </p>
              <p style={{ ...garamond, color: "#ef4444", fontStyle: "italic", fontSize: "0.98rem" }}>The story the songs cannot hold alone.</p>
            </div>

            <div style={{ background: "#121010", border: "1px solid rgba(240,234,216,0.12)", borderRadius: "6px", padding: "2rem" }}>
              <h3 style={{ ...cinzel, color: "#ef4444", fontSize: "1.2rem", fontWeight: 700, marginBottom: "1rem" }}>THE COMICS</h3>
              <p style={{ ...garamond, color: "#c9c0ae", fontSize: "1.08rem", lineHeight: 1.65, marginBottom: "1.25rem" }}>
                2 full-color glossy comic books: one an alchemical fantasy, the other a covert spy thriller: where the hidden war and the soul's journey collide.
              </p>
              <p style={{ ...garamond, color: "#ef4444", fontStyle: "italic", fontSize: "0.98rem" }}>The visual reckoning.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ══ 5. ORIGIN / THREE CONTINENTS ══════════════════════════ */}
      <section style={{ padding: "5rem 1.5rem", textAlign: "center", borderTop: "1px solid rgba(239,68,68,0.14)" }}>
        <div className="max-w-5xl mx-auto">
          <p style={{ ...cinzel, color: "#ef4444", fontSize: "0.75rem", letterSpacing: "0.35em", textTransform: "uppercase", marginBottom: "0.75rem" }}>
            ORIGIN
          </p>
          <h2 style={{ ...cinzel, fontSize: "clamp(1.75rem, 4vw, 2.75rem)", color: "#f0ead8", marginBottom: "2.25rem" }}>
            CONCEIVED ACROSS THREE CONTINENTS
          </h2>
          <img
            src="/cwm-preview/cwm-world-map.png?v=20261230b"
            alt="Conceived across three continents map"
            className="w-full h-auto rounded shadow-2xl mx-auto mb-8"
            style={{ border: "1px solid rgba(239,68,68,0.22)" }}
          />
          <p style={{ ...garamond, color: "#c9c0ae", fontSize: "1.2rem", fontStyle: "italic" }}>
            Every demo was recorded raw in bedroom studios, late nights, no budget. That rawness is preserved in the DNA of the work.
          </p>
        </div>
      </section>

      {/* ══ 6. CHOOSE YOUR ROLE IN THIS STORY ═════════════════════ */}
      <section style={{ padding: "5rem 1.5rem", borderTop: "1px solid rgba(239,68,68,0.14)" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p style={{ ...cinzel, color: "#ef4444", fontSize: "0.75rem", letterSpacing: "0.35em", textTransform: "uppercase", marginBottom: "0.75rem" }}>
              INVESTOR GATES ARE OPEN
            </p>
            <h2 style={{ ...cinzel, fontSize: "clamp(1.75rem, 4vw, 2.75rem)", color: "#f0ead8", marginBottom: "0.5rem" }}>
              CHOOSE YOUR ROLE IN THIS STORY
            </h2>
            <p style={{ ...garamond, color: "#a89f8d", fontStyle: "italic", fontSize: "1.05rem" }}>
              Each tier is a deeper transmission. Once a spot is filled, it is gone.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                tier: "TIER I",
                name: "SIGNAL",
                accent: "#ef4444",
                badge: null,
                items: [
                  "Full album access on OmegaBone.com",
                  "Command the Room: 5-lesson course",
                  "NFT ownership token",
                  "Private access to the vault",
                ],
                cta: "CHOOSE SIGNAL",
                href: "https://www.paypal.com/ncp/payment/CVQPN7RHR5PF4",
              },
              {
                tier: "TIER II",
                name: "RESONANCE",
                accent: "#ef4444",
                badge: null,
                items: [
                  "Everything in The Frequency",
                  "Month-long group course with Omega",
                  "Live group session, recorded for your vault",
                  "Named in the album credits",
                  "Come With Me 2",
                ],
                cta: "CHOOSE RESONANCE",
                href: "https://www.paypal.com/ncp/payment/9EDMDHLFX5LS6",
              },
              {
                tier: "TIER III",
                name: "TRANSMISSION",
                accent: "#ef4444",
                badge: "MOST COVETED",
                items: [
                  "Everything in The Signal +",
                  "3-month private course with Omega",
                  "Direct access: voice notes and session feedback",
                  "3 spots only",
                ],
                cta: "CHOOSE TRANSMISSION",
                href: "https://www.paypal.com/ncp/payment/SP8W8T6HFKZCQ",
              },
              {
                tier: "TIER IV",
                name: "FREQUENCY",
                accent: "#d4af37",
                badge: "ONLY ONE",
                items: [
                  "By application only. One spot.",
                  "Omega travels to your location",
                  "Full album co-created on site",
                  "Songwriting, production, vocal coaching",
                  "Live concert to launch your record",
                ],
                cta: "CHOOSE FREQUENCY",
                href: "https://www.paypal.com/ncp/payment/4RH7VMNH8EP5G",
              },
            ].map((t) => (
              <div
                key={t.name}
                style={{
                  position: "relative",
                  background: "#121010",
                  border: `1px solid ${t.badge ? t.accent : "rgba(240,234,216,0.14)"}`,
                  borderRadius: "8px",
                  padding: "1.75rem 1.5rem",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                {t.badge && (
                  <span
                    style={{
                      ...cinzel,
                      position: "absolute",
                      top: "-12px",
                      left: "50%",
                      transform: "translateX(-50%)",
                      background: t.accent,
                      color: "#0c0c0c",
                      fontSize: "0.65rem",
                      fontWeight: 700,
                      letterSpacing: "0.14em",
                      padding: "0.25rem 0.75rem",
                      borderRadius: "9999px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {t.badge}
                  </span>
                )}
                <div>
                  <p style={{ ...cinzel, color: "#8c8374", fontSize: "0.68rem", letterSpacing: "0.2em" }}>{t.tier}</p>
                  <h3 style={{ ...cinzel, color: "#f0ead8", fontSize: "1.25rem", fontWeight: 700, marginBottom: "1.25rem" }}>{t.name}</h3>
                  <ul className="space-y-2.5 mb-6">
                    {t.items.map((item) => (
                      <li key={item} style={{ ...garamond, color: "#c9c0ae", fontSize: "0.98rem", display: "flex", gap: "0.5rem" }}>
                        <span style={{ color: t.accent }}>✦</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href={t.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    ...cinzel,
                    background: t.accent,
                    color: "#0c0c0c",
                    fontWeight: 700,
                    fontSize: "0.72rem",
                    letterSpacing: "0.14em",
                    padding: "0.8rem 1rem",
                    borderRadius: "9999px",
                    textAlign: "center",
                    display: "block",
                    textDecoration: "none",
                  }}
                >
                  {t.cta}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ STICKY MINI PLAYER ═════════════════════════════════ */}
      {activeTrack && (
        <div
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 50,
            background: "rgba(12,12,12,0.95)",
            backdropFilter: "blur(10px)",
            borderTop: "1px solid rgba(239,68,68,0.45)",
            padding: "0.75rem 1.5rem",
          }}
        >
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => handleCardClick(activeIndex!)}
                aria-label={isPlaying ? "Pause sample" : "Play sample"}
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "9999px",
                  background: "#ef4444",
                  color: "#0c0c0c",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
              </button>
              <div className="min-w-0">
                <p style={{ ...cinzel, color: "#f0ead8", fontSize: "0.85rem", fontWeight: 700 }} className="truncate">
                  {activeTrack.num}. {activeTrack.title}
                </p>
                <p style={{ ...garamond, color: "#a89f8d", fontSize: "0.85rem" }} className="truncate">
                  {activeTrack.arcana} · {activeTrack.city}
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-3 flex-1 max-w-xs">
              <Volume2 size={15} color="#ef4444" />
              <div className="flex-1 bg-[#241c1c] h-1.5 rounded-full overflow-hidden">
                <div style={{ width: `${progress}%`, height: "100%", background: "#ef4444" }} />
              </div>
              <span style={{ ...cinzel, color: "#a89f8d", fontSize: "0.72rem" }}>
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <a
              href={BANDCAMP_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                ...cinzel,
                color: "#d4af37",
                fontSize: "0.72rem",
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                whiteSpace: "nowrap",
              }}
            >
              Buy Full Track →
            </a>
          </div>
        </div>
      )}

      <p className="bg-[#080707] text-[#a89f8d]/60 text-center text-xs py-5 border-t border-white/10">
        © QB1 Edutainment 2027
      </p>
      <Footer />
    </div>
  );
}
