import { useState, useEffect, useCallback } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { SiteHeader } from "../components/SiteHeader";
import { Footer } from "../components/Footer";

type AlbumFilter = "all" | "CWM1" | "CWM2";
type ElementFilter = "all" | "Aether" | "Air" | "Water";

interface DeckCard {
  id: string;
  album: "CWM1" | "CWM2";
  element: "Aether" | "Air" | "Water";
  arcana: string;
  song: string;
  location: string;
  src: string;
}

const DECK_CARDS: DeckCard[] = [
  // CWM1 — Come With Me (10 of 10 Locked)
  {
    id: "cwm1-00",
    album: "CWM1",
    element: "Aether",
    arcana: "0 · The Fool",
    song: "Beautiful",
    location: "Santa Monica",
    src: "/deck/cwm1-00-fool.webp",
  },
  {
    id: "cwm1-01",
    album: "CWM1",
    element: "Aether",
    arcana: "VI · The Lovers",
    song: "One",
    location: "Las Vegas",
    src: "/deck/cwm1-01-lovers.webp",
  },
  {
    id: "cwm1-02",
    album: "CWM1",
    element: "Aether",
    arcana: "III · The Empress",
    song: "Top of the World",
    location: "Düsseldorf",
    src: "/deck/cwm1-02-empress.webp",
  },
  {
    id: "cwm1-03",
    album: "CWM1",
    element: "Aether",
    arcana: "XIII · Death",
    song: "The Beast",
    location: "Nierstein",
    src: "/deck/cwm1-03-death.webp",
  },
  {
    id: "cwm1-04",
    album: "CWM1",
    element: "Aether",
    arcana: "XVIII · The Moon",
    song: "I Am",
    location: "Frankfurt",
    src: "/deck/cwm1-04-moon.webp",
  },
  {
    id: "cwm1-05",
    album: "CWM1",
    element: "Air",
    arcana: "Six of Swords",
    song: "Mirror",
    location: "Seoul",
    src: "/deck/cwm1-05-six-swords.webp",
  },
  {
    id: "cwm1-06",
    album: "CWM1",
    element: "Water",
    arcana: "Knight of Cups",
    song: "Dreams",
    location: "Tokyo",
    src: "/deck/cwm1-06-knight-cups.webp",
  },
  {
    id: "cwm1-07",
    album: "CWM1",
    element: "Aether",
    arcana: "XII · The Hanged Man",
    song: "Born Again",
    location: "Lombok",
    src: "/deck/cwm1-07-hanged-man.webp",
  },
  {
    id: "cwm1-08",
    album: "CWM1",
    element: "Aether",
    arcana: "XIX · The Sun",
    song: "Light of GOD",
    location: "Havana",
    src: "/deck/cwm1-08-sun.webp",
  },
  {
    id: "cwm1-09",
    album: "CWM1",
    element: "Water",
    arcana: "Ten of Cups",
    song: "Come With Me",
    location: "MegaVerse",
    src: "/deck/cwm1-09-ten-cups.webp",
  },

  // CWM2 (6 of 13 Locked)
  {
    id: "cwm2-devil",
    album: "CWM2",
    element: "Aether",
    arcana: "XV · The Devil",
    song: "Rumplestiltskin",
    location: "Hillcrest",
    src: "/deck/cwm2-devil.webp",
  },
  {
    id: "cwm2-werewolf",
    album: "CWM2",
    element: "Air",
    arcana: "Five of Swords",
    song: "Werewolf",
    location: "Hillcrest",
    src: "/deck/cwm2-werewolf-5-swords.webp",
  },
  {
    id: "cwm2-vampire",
    album: "CWM2",
    element: "Air",
    arcana: "Seven of Swords",
    song: "Dracula",
    location: "Hillcrest",
    src: "/deck/cwm2-vampire-7-swords.webp",
  },
  {
    id: "cwm2-fallen-angels",
    album: "CWM2",
    element: "Air",
    arcana: "Nine of Swords",
    song: "Kingdom of Fallen Angels",
    location: "Hollywood",
    src: "/deck/cwm2-fallen-angels-9-swords.webp",
  },
  {
    id: "cwm2-zombies",
    album: "CWM2",
    element: "Water",
    arcana: "Seven of Cups",
    song: "Teachers (Zombies)",
    location: "Hillcrest",
    src: "/deck/cwm2-zombies-7-cups.webp",
  },
  {
    id: "cwm2-foxcat",
    album: "CWM2",
    element: "Water",
    arcana: "Nine of Cups",
    song: "Close Friends (Fox & Cat)",
    location: "Hillcrest",
    src: "/deck/cwm2-foxcat-9-cups.webp",
  },
];

export function DeckPage() {
  const [album, setAlbum] = useState<AlbumFilter>("all");
  const [element, setElement] = useState<ElementFilter>("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    document.title = "The Harmonic Deck — Omega Bone";
  }, []);

  const filtered = DECK_CARDS.filter((c) => {
    if (album !== "all" && c.album !== album) return false;
    if (element !== "all" && c.element !== element) return false;
    return true;
  });

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev - 1 + filtered.length) % filtered.length
    );
  }, [filtered.length]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev + 1) % filtered.length
    );
  }, [filtered.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, handlePrev, handleNext]);

  const activeCard = activeIndex !== null ? filtered[activeIndex] : null;

  const pillClass = (selected: boolean) =>
    `px-4 py-1.5 rounded-full text-xs tracking-[0.14em] uppercase transition-all cursor-pointer border ${
      selected
        ? "bg-[#f0ead8] text-[#0c0c0c] border-[#f0ead8] font-semibold"
        : "bg-transparent text-[#f0ead8]/75 border-[#f0ead8]/20 hover:border-[#f0ead8]/60 hover:text-[#f0ead8]"
    }`;

  return (
    <div className="min-h-screen bg-[#0c0c0c] text-[#f0ead8] flex flex-col">
      <SiteHeader />

      <main className="flex-1 pt-28 pb-20 px-4 sm:px-8 max-w-7xl mx-auto w-full">
        {/* Header */}
        <header className="text-center mb-10">
          <p className="text-xs tracking-[0.3em] uppercase text-[#ef4444] mb-3">
            OMEGA B•O•N•E
          </p>
          <h1 className="text-3xl sm:text-5xl font-light tracking-[0.12em] uppercase text-[#f0ead8] mb-3">
            The Harmonic Deck
          </h1>
          <p className="text-sm text-[#f0ead8]/65 tracking-wide">
            {DECK_CARDS.length} Locked Transparent-Frame Tarot Cards · CWM1 (10) &amp; CWM2 (6)
          </p>
        </header>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-12">
          <button className={pillClass(album === "all")} onClick={() => { setAlbum("all"); setActiveIndex(null); }}>
            All ({DECK_CARDS.length})
          </button>
          <button className={pillClass(album === "CWM1")} onClick={() => { setAlbum("CWM1"); setActiveIndex(null); }}>
            CWM1 (10)
          </button>
          <button className={pillClass(album === "CWM2")} onClick={() => { setAlbum("CWM2"); setActiveIndex(null); }}>
            CWM2 (6)
          </button>

          <span className="mx-2 text-[#f0ead8]/25 hidden sm:inline">|</span>

          <button className={pillClass(element === "all")} onClick={() => { setElement("all"); setActiveIndex(null); }}>
            All Elements
          </button>
          <button className={pillClass(element === "Aether")} onClick={() => { setElement("Aether"); setActiveIndex(null); }}>
            Aether
          </button>
          <button className={pillClass(element === "Air")} onClick={() => { setElement("Air"); setActiveIndex(null); }}>
            Air · Swords
          </button>
          <button className={pillClass(element === "Water")} onClick={() => { setElement("Water"); setActiveIndex(null); }}>
            Water · Cups
          </button>
        </div>

        {/* Transparent Card Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 sm:gap-10">
          {filtered.map((card, idx) => (
            <button
              key={card.id}
              onClick={() => setActiveIndex(idx)}
              className="group text-left flex flex-col items-center focus:outline-none cursor-pointer"
            >
              <div className="w-full aspect-square flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03]">
                <img
                  src={card.src}
                  alt={`${card.arcana} — ${card.song}`}
                  loading="lazy"
                  className="w-full h-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
                />
              </div>
              <div className="mt-3 text-center">
                <p className="text-[11px] tracking-[0.18em] uppercase text-[#ef4444]/90">
                  {card.album} · {card.arcana}
                </p>
                <p className="text-sm text-[#f0ead8] font-medium mt-0.5">
                  {card.song}
                </p>
                <p className="text-xs text-[#f0ead8]/50 mt-0.5">
                  {card.location}
                </p>
              </div>
            </button>
          ))}
        </div>
      </main>

      {/* Lightbox */}
      {activeCard && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveIndex(null)}
        >
          <button
            aria-label="Close"
            onClick={() => setActiveIndex(null)}
            className="absolute top-5 right-5 p-2 rounded-full text-[#f0ead8]/80 hover:text-[#f0ead8] hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                aria-label="Previous card"
                onClick={(e) => { e.stopPropagation(); handlePrev(); }}
                className="absolute left-3 sm:left-6 p-3 rounded-full text-[#f0ead8]/80 hover:text-[#f0ead8] hover:bg-white/10 transition cursor-pointer"
              >
                <ChevronLeft className="w-7 h-7" />
              </button>
              <button
                aria-label="Next card"
                onClick={(e) => { e.stopPropagation(); handleNext(); }}
                className="absolute right-3 sm:right-6 p-3 rounded-full text-[#f0ead8]/80 hover:text-[#f0ead8] hover:bg-white/10 transition cursor-pointer"
              >
                <ChevronRight className="w-7 h-7" />
              </button>
            </>
          )}

          <div
            className="max-w-2xl w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeCard.src}
              alt={`${activeCard.arcana} — ${activeCard.song}`}
              className="max-h-[76vh] w-auto object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
            />
            <div className="mt-4 text-center">
              <p className="text-xs tracking-[0.22em] uppercase text-[#ef4444]">
                {activeCard.album} · {activeCard.element} · {activeCard.arcana}
              </p>
              <p className="text-lg text-[#f0ead8] font-medium mt-1">
                {activeCard.song} — {activeCard.location}
              </p>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
