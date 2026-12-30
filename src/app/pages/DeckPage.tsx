import { useState, useEffect, useCallback } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { SiteHeader } from "../components/SiteHeader";
import { Footer } from "../components/Footer";
import logoImg from "../../assets/omegabone-logo-trimmed.png";

export type AlbumKey = "CWM1" | "CWM2" | "CWM3" | "CWM4";
type AlbumFilter = "all" | AlbumKey;
type ElementKey = "Aether" | "Air" | "Water" | "Earth" | "Fire";
type ElementFilter = "all" | ElementKey;

export interface DeckCard {
  id: string;
  album: AlbumKey;
  order: number;
  displayNum: string;
  element: ElementKey;
  arcana: string;
  song: string;
  subtitle?: string;
  src?: string; // present when locked; otherwise renders empty elemental frame
}

export const FRAME_BY_ELEMENT: Record<ElementKey, string> = {
  Aether: "/deck/frame-aether.webp",
  Air: "/deck/frame-air.webp",
  Water: "/deck/frame-water.webp",
  Earth: "/deck/frame-earth.webp",
  Fire: "/deck/frame-fire.webp",
};

interface AlbumMeta {
  key: AlbumKey;
  title: string;
  subtitle: string;
  coverSrc?: string;
}

export const ALBUMS: AlbumMeta[] = [
  { key: "CWM1", title: "Come With Me", subtitle: "10 Cards", coverSrc: "/deck/cwm1-album-cover.webp?v=20261230b" },
  { key: "CWM2", title: "Come With Me II: Fairytales", subtitle: "13 Cards", coverSrc: "/deck/cwm2-album-cover.webp?v=20261230b" },
  { key: "CWM3", title: "Come With Me III: The Network (XAisle)", subtitle: "33 Cards", coverSrc: "/deck/cwm3-album-cover.webp?v=20261230b" },
  { key: "CWM4", title: "Come With Me IV: MegaVerse 2030", subtitle: "22 Cards", coverSrc: "/deck/cwm4-album-cover.webp?v=20261230b" },
];

export const DECK_CARDS: DeckCard[] = [
  // ── CwM 1: Come With Me (T 1–10, S 0–9 — 10 of 10 Complete) ──
  { id: "cwm1-00", album: "CWM1", order: 0, displayNum: "00", element: "Aether", arcana: "0 · The Fool", song: "Beautiful", subtitle: "Santa Monica", src: "/deck/cwm1-00-fool.webp" },
  { id: "cwm1-01", album: "CWM1", order: 1, displayNum: "01", element: "Aether", arcana: "VI · The Lovers", song: "One Afternoon", subtitle: "Las Vegas", src: "/deck/cwm1-01-lovers.webp" },
  { id: "cwm1-02", album: "CWM1", order: 2, displayNum: "02", element: "Aether", arcana: "III · The Empress", song: "Top of the World", subtitle: "Düsseldorf", src: "/deck/cwm1-02-empress.webp" },
  { id: "cwm1-03", album: "CWM1", order: 3, displayNum: "03", element: "Aether", arcana: "XIII · Death", song: "The Beast", subtitle: "Nierstein", src: "/deck/cwm1-03-death.webp" },
  { id: "cwm1-04", album: "CWM1", order: 4, displayNum: "04", element: "Aether", arcana: "XVIII · The Moon", song: "I Am", subtitle: "Frankfurt", src: "/deck/cwm1-04-moon.webp" },
  { id: "cwm1-05", album: "CWM1", order: 5, displayNum: "05", element: "Air", arcana: "Six of Swords", song: "Mirror", subtitle: "Seoul", src: "/deck/cwm1-05-six-swords.webp" },
  { id: "cwm1-06", album: "CWM1", order: 6, displayNum: "06", element: "Water", arcana: "Knight of Cups", song: "Dreams", subtitle: "Tokyo", src: "/deck/cwm1-06-knight-cups.webp" },
  { id: "cwm1-07", album: "CWM1", order: 7, displayNum: "07", element: "Aether", arcana: "XII · The Hanged Man", song: "Born Again", subtitle: "Sumbawa", src: "/deck/cwm1-07-hanged-man.webp" },
  { id: "cwm1-08", album: "CWM1", order: 8, displayNum: "08", element: "Aether", arcana: "XIX · The Sun", song: "Light of GOD", subtitle: "Havana", src: "/deck/cwm1-08-sun.webp" },
  { id: "cwm1-09", album: "CWM1", order: 9, displayNum: "09", element: "Water", arcana: "Ten of Cups", song: "Come With Me", subtitle: "MegaVerse", src: "/deck/cwm1-09-ten-cups.webp" },

  // ── CwM 2: FairyTales (T 11–23, S 1–13 — 9 of 13 Complete) ──
  { id: "cwm2-01", album: "CWM2", order: 1, displayNum: "01", element: "Aether", arcana: "X · Wheel of Fortune", song: "School in China", subtitle: "Glass Palace", src: "/deck/cwm2-wheel-of-fortune.webp" },
  { id: "cwm2-02", album: "CWM2", order: 2, displayNum: "02", element: "Air", arcana: "Nine of Swords", song: "Covid", subtitle: "Kingdom of Fallen Angels", src: "/deck/cwm2-fallen-angels-9-swords.webp" },
  { id: "cwm2-03", album: "CWM2", order: 3, displayNum: "03", element: "Fire", arcana: "Four of Wands", song: "Kathy", subtitle: "The Fairy", src: "/deck/cwm2-fairy-4-wands.webp" },
  { id: "cwm2-04", album: "CWM2", order: 4, displayNum: "04", element: "Earth", arcana: "Ten of Pentacles", song: "Castle on the Hill", subtitle: "Hillcrest" },
  { id: "cwm2-05", album: "CWM2", order: 5, displayNum: "05", element: "Aether", arcana: "XV · The Devil", song: "Rumplestiltskin", subtitle: "Persons", src: "/deck/cwm2-devil.webp" },
  { id: "cwm2-06", album: "CWM2", order: 6, displayNum: "06", element: "Water", arcana: "Nine of Cups", song: "Fox and Cat", subtitle: "Deanna & Tomiko", src: "/deck/cwm2-foxcat-9-cups.webp" },
  { id: "cwm2-07", album: "CWM2", order: 7, displayNum: "07", element: "Air", arcana: "Seven of Swords", song: "Dracula", subtitle: "Vampire", src: "/deck/cwm2-vampire-7-swords.webp" },
  { id: "cwm2-08", album: "CWM2", order: 8, displayNum: "08", element: "Air", arcana: "Five of Swords", song: "Werewolf", subtitle: "Nico", src: "/deck/cwm2-werewolf-5-swords.webp" },
  { id: "cwm2-09", album: "CWM2", order: 9, displayNum: "09", element: "Water", arcana: "Seven of Cups", song: "Zombies", subtitle: "Teachers", src: "/deck/cwm2-zombies-7-cups.webp" },
  { id: "cwm2-10", album: "CWM2", order: 10, displayNum: "10", element: "Fire", arcana: "Five of Wands", song: "Wicked Queen", subtitle: "Hansel and Gretel" },
  { id: "cwm2-11", album: "CWM2", order: 11, displayNum: "11", element: "Air", arcana: "Ten of Swords", song: "The Long Winter" },
  { id: "cwm2-12", album: "CWM2", order: 12, displayNum: "12", element: "Aether", arcana: "XVI · The Tower", song: "Troll", subtitle: "Three Billy Goats Gruff" },
  { id: "cwm2-13", album: "CWM2", order: 13, displayNum: "13", element: "Aether", arcana: "VIII · Strength", song: "Dragon", subtitle: "Restoration", src: "/deck/cwm2-strength.webp" },

  // ── CwM 3: Network (X Aisle) (T 24–56, 33 cards) ──
  { id: "cwm3-01", album: "CWM3", order: 1, displayNum: "01", element: "Aether", arcana: "VII · The Chariot", song: "Flight to Malaysia" },
  { id: "cwm3-02", album: "CWM3", order: 2, displayNum: "02", element: "Aether", arcana: "XIV · Temperance", song: "13th Floor" },
  { id: "cwm3-03", album: "CWM3", order: 3, displayNum: "03", element: "Water", arcana: "Three of Cups", song: "Breakfast Table" },
  { id: "cwm3-04", album: "CWM3", order: 4, displayNum: "04", element: "Water", arcana: "Five of Cups", song: "Breakfast Table", subtitle: "Mateusz" },
  { id: "cwm3-05", album: "CWM3", order: 5, displayNum: "05", element: "Air", arcana: "Page of Swords", song: "Breakfast Table", subtitle: "Adrian" },
  { id: "cwm3-06", album: "CWM3", order: 6, displayNum: "06", element: "Earth", arcana: "Nine of Pentacles", song: "Breakfast Table", subtitle: "Susan Virgo" },
  { id: "cwm3-07", album: "CWM3", order: 7, displayNum: "07", element: "Air", arcana: "King of Swords", song: "Breakfast Table", subtitle: "French Adam" },
  { id: "cwm3-08", album: "CWM3", order: 8, displayNum: "08", element: "Water", arcana: "Two of Cups", song: "Breakfast Table", subtitle: "Serge" },
  { id: "cwm3-09", album: "CWM3", order: 9, displayNum: "09", element: "Aether", arcana: "XXI · The World", song: "L2S February Concert" },
  { id: "cwm3-10", album: "CWM3", order: 10, displayNum: "10", element: "Aether", arcana: "XVII · The Star", song: "L2S February Concert", subtitle: "Ira" },
  { id: "cwm3-11", album: "CWM3", order: 11, displayNum: "11", element: "Earth", arcana: "Knight of Pentacles", song: "L2S February Concert", subtitle: "Antoine" },
  { id: "cwm3-12", album: "CWM3", order: 12, displayNum: "12", element: "Air", arcana: "Ace of Swords", song: "L2S February Concert", subtitle: "Šimon" },
  { id: "cwm3-13", album: "CWM3", order: 13, displayNum: "13", element: "Aether", arcana: "I · The Magician", song: "Valentine's Concert" },
  { id: "cwm3-14", album: "CWM3", order: 14, displayNum: "14", element: "Water", arcana: "Six of Cups", song: "Valentine's Concert", subtitle: "Arron" },
  { id: "cwm3-15", album: "CWM3", order: 15, displayNum: "15", element: "Fire", arcana: "Queen of Wands", song: "Valentine's Concert", subtitle: "Maanasa" },
  { id: "cwm3-16", album: "CWM3", order: 16, displayNum: "16", element: "Water", arcana: "King of Cups", song: "Valentine's Concert", subtitle: "Braxton" },
  { id: "cwm3-17", album: "CWM3", order: 17, displayNum: "17", element: "Aether", arcana: "XI · Justice", song: "Being Neurospicy" },
  { id: "cwm3-18", album: "CWM3", order: 18, displayNum: "18", element: "Fire", arcana: "Eight of Wands", song: "Shifting Timelines with Lightning" },
  { id: "cwm3-19", album: "CWM3", order: 19, displayNum: "19", element: "Water", arcana: "Page of Cups", song: "Shifting Timelines", subtitle: "Souvik" },
  { id: "cwm3-20", album: "CWM3", order: 20, displayNum: "20", element: "Water", arcana: "Queen of Cups", song: "Shifting Timelines", subtitle: "Daniella" },
  { id: "cwm3-21", album: "CWM3", order: 21, displayNum: "21", element: "Fire", arcana: "King of Wands", song: "Shifting Timelines", subtitle: "Sammarth" },
  { id: "cwm3-22", album: "CWM3", order: 22, displayNum: "22", element: "Aether", arcana: "II · The High Priestess", song: "Shifting Timelines", subtitle: "Seiko" },
  { id: "cwm3-23", album: "CWM3", order: 23, displayNum: "23", element: "Air", arcana: "Eight of Swords", song: "Immigration to Lombok" },
  { id: "cwm3-24", album: "CWM3", order: 24, displayNum: "24", element: "Earth", arcana: "Ace of Pentacles", song: "Immigration to Lombok", subtitle: "Sam" },
  { id: "cwm3-25", album: "CWM3", order: 25, displayNum: "25", element: "Air", arcana: "Queen of Swords", song: "Immigration to Lombok", subtitle: "Helen" },
  { id: "cwm3-26", album: "CWM3", order: 26, displayNum: "26", element: "Fire", arcana: "Knight of Wands", song: "Immigration to Lombok", subtitle: "Danette" },
  { id: "cwm3-27", album: "CWM3", order: 27, displayNum: "27", element: "Water", arcana: "Ace of Cups", song: "Kris & Sonia's Wedding" },
  { id: "cwm3-28", album: "CWM3", order: 28, displayNum: "28", element: "Fire", arcana: "Six of Wands", song: "Finishing This Project" },
  { id: "cwm3-29", album: "CWM3", order: 29, displayNum: "29", element: "Aether", arcana: "V · The Hierophant", song: "Finishing This Project", subtitle: "Marketing Myself (Being Seen)" },
  { id: "cwm3-30", album: "CWM3", order: 30, displayNum: "30", element: "Aether", arcana: "XX · Judgement", song: "Finishing This Project", subtitle: "Album Release" },
  { id: "cwm3-31", album: "CWM3", order: 31, displayNum: "31", element: "Fire", arcana: "Ace of Wands", song: "Finishing This Project", subtitle: "Kate" },
  { id: "cwm3-32", album: "CWM3", order: 32, displayNum: "32", element: "Earth", arcana: "Queen of Pentacles", song: "Finishing This Project", subtitle: "Meta Muse" },
  { id: "cwm3-33", album: "CWM3", order: 33, displayNum: "33", element: "Aether", arcana: "IV · The Emperor", song: "Balaji and Technomancy" },

  // ── CwM 4: MegaVerse: Frequency Architect (T 57–78, 22 cards) ──
  { id: "cwm4-01", album: "CWM4", order: 1, displayNum: "01", element: "Aether", arcana: "IX · The Hermit", song: "Frequency", src: "/deck/cwm4-01-hermit-frequency.webp" },
  { id: "cwm4-02", album: "CWM4", order: 2, displayNum: "02", element: "Air", arcana: "Three of Swords", song: "Sanctuary" },
  { id: "cwm4-03", album: "CWM4", order: 3, displayNum: "03", element: "Earth", arcana: "Four of Pentacles", song: "Sanctuary" },
  { id: "cwm4-04", album: "CWM4", order: 4, displayNum: "04", element: "Earth", arcana: "Five of Pentacles", song: "Sanctuary" },
  { id: "cwm4-05", album: "CWM4", order: 5, displayNum: "05", element: "Fire", arcana: "Seven of Wands", song: "Resonance" },
  { id: "cwm4-06", album: "CWM4", order: 6, displayNum: "06", element: "Fire", arcana: "Nine of Wands", song: "Resonance" },
  { id: "cwm4-07", album: "CWM4", order: 7, displayNum: "07", element: "Fire", arcana: "Ten of Wands", song: "Resonance" },
  { id: "cwm4-08", album: "CWM4", order: 8, displayNum: "08", element: "Air", arcana: "Knight of Swords", song: "Resonance" },
  { id: "cwm4-09", album: "CWM4", order: 9, displayNum: "09", element: "Water", arcana: "Four of Cups", song: "Attunement" },
  { id: "cwm4-10", album: "CWM4", order: 10, displayNum: "10", element: "Air", arcana: "Two of Swords", song: "Attunement" },
  { id: "cwm4-11", album: "CWM4", order: 11, displayNum: "11", element: "Air", arcana: "Four of Swords", song: "Attunement" },
  { id: "cwm4-12", album: "CWM4", order: 12, displayNum: "12", element: "Earth", arcana: "Three of Pentacles", song: "Architects" },
  { id: "cwm4-13", album: "CWM4", order: 13, displayNum: "13", element: "Earth", arcana: "Eight of Pentacles", song: "Architects" },
  { id: "cwm4-14", album: "CWM4", order: 14, displayNum: "14", element: "Earth", arcana: "Page of Pentacles", song: "Architects" },
  { id: "cwm4-15", album: "CWM4", order: 15, displayNum: "15", element: "Earth", arcana: "Two of Pentacles", song: "Harmonics" },
  { id: "cwm4-16", album: "CWM4", order: 16, displayNum: "16", element: "Earth", arcana: "Six of Pentacles", song: "Harmonics" },
  { id: "cwm4-17", album: "CWM4", order: 17, displayNum: "17", element: "Earth", arcana: "Seven of Pentacles", song: "Harmonics" },
  { id: "cwm4-18", album: "CWM4", order: 18, displayNum: "18", element: "Earth", arcana: "King of Pentacles", song: "Harmonics" },
  { id: "cwm4-19", album: "CWM4", order: 19, displayNum: "19", element: "Water", arcana: "Eight of Cups", song: "Horizon" },
  { id: "cwm4-20", album: "CWM4", order: 20, displayNum: "20", element: "Fire", arcana: "Two of Wands", song: "Horizon" },
  { id: "cwm4-21", album: "CWM4", order: 21, displayNum: "21", element: "Fire", arcana: "Three of Wands", song: "Horizon" },
  { id: "cwm4-22", album: "CWM4", order: 22, displayNum: "22", element: "Fire", arcana: "Page of Wands", song: "Horizon" },
];

export function DeckPage() {
  const [albumFilter, setAlbumFilter] = useState<AlbumFilter>("all");
  const [elementFilter, setElementFilter] = useState<ElementFilter>("all");
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    document.title = "The Harmonic Deck — Omega Bone";
  }, []);

  const totalLocked = DECK_CARDS.filter((c) => Boolean(c.src)).length;

  const visibleAlbums = ALBUMS.filter(
    (a) => albumFilter === "all" || a.key === albumFilter
  );

  interface LightboxItem {
    id: string;
    src: string;
    label: string;
    title: string;
    subtitle?: string;
  }

  const visibleLightboxItems: LightboxItem[] = (() => {
    if (elementFilter !== "all") {
      return DECK_CARDS.filter(
        (c) =>
          Boolean(c.src) &&
          c.element === elementFilter &&
          (albumFilter === "all" || c.album === albumFilter)
      ).map((c) => ({
        id: c.id,
        src: c.src!,
        label: `${c.album} · #${c.displayNum} · ${c.element} · ${c.arcana}`,
        title: c.song,
        subtitle: c.subtitle,
      }));
    }

    const items: LightboxItem[] = [];
    for (const albumMeta of visibleAlbums) {
      if (albumMeta.coverSrc) {
        items.push({
          id: `cover-${albumMeta.key}`,
          src: albumMeta.coverSrc,
          label: `${albumMeta.key} · Album Cover`,
          title: albumMeta.title,
        });
      }
      const albumCards = DECK_CARDS.filter(
        (c) => c.album === albumMeta.key && Boolean(c.src)
      ).sort((a, b) => a.order - b.order);
      for (const c of albumCards) {
        items.push({
          id: c.id,
          src: c.src!,
          label: `${c.album} · #${c.displayNum} · ${c.element} · ${c.arcana}`,
          title: c.song,
          subtitle: c.subtitle,
        });
      }
    }
    return items;
  })();

  const activeIndex = activeCardId
    ? visibleLightboxItems.findIndex((c) => c.id === activeCardId)
    : -1;
  const activeItem = activeIndex >= 0 ? visibleLightboxItems[activeIndex] : null;

  const handlePrev = useCallback(() => {
    if (visibleLightboxItems.length === 0 || activeIndex < 0) return;
    const nextIdx = (activeIndex - 1 + visibleLightboxItems.length) % visibleLightboxItems.length;
    setActiveCardId(visibleLightboxItems[nextIdx].id);
  }, [activeIndex, visibleLightboxItems]);

  const handleNext = useCallback(() => {
    if (visibleLightboxItems.length === 0 || activeIndex < 0) return;
    const nextIdx = (activeIndex + 1) % visibleLightboxItems.length;
    setActiveCardId(visibleLightboxItems[nextIdx].id);
  }, [activeIndex, visibleLightboxItems]);

  useEffect(() => {
    setZoomed(false);
  }, [activeCardId]);

  useEffect(() => {
    if (!activeItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveCardId(null);
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeItem, handlePrev, handleNext]);

  const pillClass = (selected: boolean) =>
    `px-3.5 py-1.5 rounded-full text-xs tracking-[0.13em] uppercase transition-all cursor-pointer border ${
      selected
        ? "bg-[#f0ead8] text-[#0c0c0c] border-[#f0ead8] font-semibold"
        : "bg-transparent text-[#f0ead8]/75 border-[#f0ead8]/20 hover:border-[#f0ead8]/60 hover:text-[#f0ead8]"
    }`;

  return (
    <div className="min-h-screen bg-[#0c0c0c] text-[#f0ead8] flex flex-col">
      <SiteHeader theme="cwm" />

      <main className="flex-1 pt-28 pb-20 px-4 sm:px-8 max-w-7xl mx-auto w-full">
        {/* Header */}
        <header className="text-center mb-10">
          <img
            src={logoImg}
            alt="Omega Bone"
            className="mx-auto mb-3 h-auto opacity-90"
            style={{ width: "min(130px, 38vw)", filter: "invert(1)" }}
          />
          <h1 className="text-3xl sm:text-5xl font-light tracking-[0.12em] uppercase text-[#f0ead8] mb-3">
            The Harmonic Deck
          </h1>
          <p className="text-sm text-[#f0ead8]/65 tracking-wide">
            {totalLocked} of {DECK_CARDS.length} Cards Complete · Ordered by Album
          </p>
        </header>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-14">
          <button
            className={pillClass(albumFilter === "all" && elementFilter === "all")}
            onClick={() => { setAlbumFilter("all"); setElementFilter("all"); }}
          >
            All Albums ({totalLocked}/{DECK_CARDS.length})
          </button>
          {ALBUMS.map((a) => {
            const cards = DECK_CARDS.filter((c) => c.album === a.key);
            const done = cards.filter((c) => c.src).length;
            return (
              <button
                key={a.key}
                className={pillClass(albumFilter === a.key && elementFilter === "all")}
                onClick={() => { setAlbumFilter(a.key); setElementFilter("all"); }}
              >
                {a.key} ({done}/{cards.length})
              </button>
            );
          })}

          <span className="mx-1.5 text-[#f0ead8]/25 hidden md:inline">|</span>

          <button className={pillClass(elementFilter === "all")} onClick={() => setElementFilter("all")}>
            All Elements
          </button>
          {(["Aether", "Air", "Water", "Earth", "Fire"] as ElementKey[]).map((el) => {
            const generatedCount = DECK_CARDS.filter((c) => c.element === el && Boolean(c.src)).length;
            return (
              <button
                key={el}
                className={pillClass(elementFilter === el)}
                onClick={() => {
                  setElementFilter(el);
                  setAlbumFilter("all");
                }}
              >
                {el} ({generatedCount})
              </button>
            );
          })}
        </div>

        {/* Elemental View: generated cards only across all albums */}
        {elementFilter !== "all" ? (
          (() => {
            const elementCards = DECK_CARDS.filter(
              (c) =>
                Boolean(c.src) &&
                c.element === elementFilter &&
                (albumFilter === "all" || c.album === albumFilter)
            );
            if (elementCards.length === 0) {
              return (
                <p className="text-center text-sm text-[#f0ead8]/55 py-16">
                  No generated {elementFilter} cards yet.
                </p>
              );
            }
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 sm:gap-10">
                {elementCards.map((card) => (
                  <div
                    key={card.id}
                    onClick={() => setActiveCardId(card.id)}
                    className="group flex flex-col items-center cursor-pointer"
                  >
                    <div className="relative w-full aspect-square flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03]">
                      <img
                        src={card.src}
                        alt={`${card.arcana} — ${card.song}`}
                        loading="lazy"
                        className="w-full h-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
                      />
                    </div>
                    <div className="mt-3 text-center">
                      <p className="text-[11px] tracking-[0.18em] uppercase text-[#ef4444]/90">
                        {card.album} · {card.displayNum} · {card.arcana}
                      </p>
                      <p className="text-sm text-[#f0ead8] font-medium mt-0.5">
                        {card.song}
                      </p>
                      {card.subtitle && (
                        <p className="text-xs text-[#f0ead8]/50 mt-0.5">
                          {card.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()
        ) : (
        /* Album Sections in Exact Track Order (includes empty elemental frames for upcoming cards) */
        <div className="space-y-16">
          {visibleAlbums.map((albumMeta) => {
            const albumCards = DECK_CARDS.filter((c) => c.album === albumMeta.key).sort(
              (a, b) => a.order - b.order
            );

            if (albumCards.length === 0) return null;

            const lockedCount = albumCards.filter((c) => c.src).length;

            return (
              <section key={albumMeta.key}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 mb-8 border-b border-[#f0ead8]/15">
                  <h2 className="text-xl sm:text-2xl tracking-[0.08em] text-[#f0ead8]">
                    <span style={{ fontFamily: "'Cinzel Decorative', serif", fontWeight: 400 }}>
                      Come With Me
                    </span>
                    {albumMeta.title.length > 12 && (
                      <span
                        className="ml-2"
                        style={{ fontFamily: "'Cinzel', serif", fontWeight: 700 }}
                      >
                        {albumMeta.title.slice(13)}
                      </span>
                    )}
                  </h2>
                  <p className="text-xs tracking-[0.2em] uppercase text-[#f0ead8]/55">
                    {lockedCount} / {albumCards.length} Complete
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 sm:gap-10">
                  {albumMeta.coverSrc && (
                    <div
                      key={`cover-${albumMeta.key}`}
                      onClick={() => setActiveCardId(`cover-${albumMeta.key}`)}
                      className="group flex flex-col items-center cursor-pointer"
                    >
                      <div className="relative w-full aspect-square flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03]">
                        <img
                          src={albumMeta.coverSrc}
                          alt={`${albumMeta.title} — Album Cover`}
                          loading="lazy"
                          className="w-full h-full object-contain rounded-sm border border-[#f0ead8]/15 drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
                        />
                      </div>
                      <div className="mt-3 text-center">
                        <p className="text-[11px] tracking-[0.18em] uppercase text-[#ef4444]/90">
                          Album Cover
                        </p>
                        <p className="text-sm text-[#f0ead8] font-medium mt-0.5">
                          {albumMeta.title}
                        </p>
                      </div>
                    </div>
                  )}

                  {albumCards.map((card) => {
                    const isLocked = Boolean(card.src);
                    const imgSrc = card.src || FRAME_BY_ELEMENT[card.element];

                    return (
                      <div
                        key={card.id}
                        onClick={isLocked ? () => setActiveCardId(card.id) : undefined}
                        className={`group flex flex-col items-center ${
                          isLocked ? "cursor-pointer" : "cursor-default"
                        }`}
                      >
                        <div
                          className={`relative w-full aspect-square flex items-center justify-center transition-transform duration-300 ${
                            isLocked ? "group-hover:scale-[1.03]" : "opacity-85"
                          }`}
                        >
                          <img
                            src={imgSrc}
                            alt={`${card.arcana} — ${card.song}`}
                            loading="lazy"
                            className="w-full h-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
                          />
                          {!isLocked && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-12 pointer-events-none">
                              <span className="text-[10px] tracking-[0.26em] uppercase text-[#f0ead8]/45 mb-1.5">
                                #{card.displayNum} · {card.element}
                              </span>
                              <span className="text-sm sm:text-base font-light tracking-[0.08em] uppercase text-[#f0ead8]/85 leading-snug">
                                {card.arcana}
                              </span>
                              <span className="text-xs text-[#f0ead8]/55 mt-1.5 leading-snug">
                                {card.song}
                                {card.subtitle ? ` · ${card.subtitle}` : ""}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="mt-3 text-center">
                          <p className="text-[11px] tracking-[0.18em] uppercase text-[#ef4444]/90">
                            {card.displayNum} · {card.arcana}
                          </p>
                          <p className="text-sm text-[#f0ead8] font-medium mt-0.5">
                            {card.song}
                          </p>
                          {card.subtitle && (
                            <p className="text-xs text-[#f0ead8]/50 mt-0.5">
                              {card.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
        )}
      </main>

      {/* Lightbox (for album covers and completed cards) */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveCardId(null)}
        >
          <button
            aria-label="Close"
            onClick={() => setActiveCardId(null)}
            className="absolute top-5 right-5 p-2 rounded-full text-[#f0ead8]/80 hover:text-[#f0ead8] hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          {visibleLightboxItems.length > 1 && (
            <>
              <button
                aria-label="Previous"
                onClick={(e) => { e.stopPropagation(); handlePrev(); }}
                className="absolute left-3 sm:left-6 p-3 rounded-full text-[#f0ead8]/80 hover:text-[#f0ead8] hover:bg-white/10 transition cursor-pointer"
              >
                <ChevronLeft className="w-7 h-7" />
              </button>
              <button
                aria-label="Next"
                onClick={(e) => { e.stopPropagation(); handleNext(); }}
                className="absolute right-3 sm:right-6 p-3 rounded-full text-[#f0ead8]/80 hover:text-[#f0ead8] hover:bg-white/10 transition cursor-pointer"
              >
                <ChevronRight className="w-7 h-7" />
              </button>
            </>
          )}

          <div
            className={`flex flex-col items-center ${
              zoomed
                ? "max-w-[96vw] max-h-[92vh] overflow-auto p-2"
                : "max-w-[92vw] w-full"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeItem.src}
              alt={activeItem.title}
              onClick={() => setZoomed((z) => !z)}
              title={zoomed ? "Click to fit screen" : "Click to zoom in"}
              className={
                zoomed
                  ? "w-[950px] max-w-none h-auto object-contain cursor-zoom-out drop-shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
                  : "w-[min(950px,90vw)] max-h-[88vh] h-auto object-contain cursor-zoom-in drop-shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
              }
            />
            <div className="mt-3 text-center">
              <p className="text-xs tracking-[0.22em] uppercase text-[#ef4444]">
                {activeItem.label}
              </p>
              <p className="text-lg text-[#f0ead8] font-medium mt-1">
                {activeItem.title}
                {activeItem.subtitle ? ` — ${activeItem.subtitle}` : ""}
              </p>
              <p className="mt-1 text-[11px] tracking-[0.18em] uppercase text-[#f0ead8]/45">
                {zoomed ? "Click image to fit screen" : "Click image to zoom in"}
              </p>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
