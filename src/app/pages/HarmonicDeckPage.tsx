import { useState, useEffect, useCallback } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { SiteHeader } from "../components/SiteHeader";
import { Footer } from "../components/Footer";
import logoImg from "../../assets/omegabone-logo-trimmed.png";
import {
  ALBUMS,
  DECK_CARDS,
  FRAME_BY_ELEMENT,
  type AlbumKey,
} from "./DeckPage";

type AlbumFilter = "all" | AlbumKey;

// Public 1-card-per-song selection (41 songs across CwM 1–4)
const PUBLIC_CARD_IDS = new Set<string>([
  // CwM 1 (10 songs)
  "cwm1-00",
  "cwm1-01",
  "cwm1-02",
  "cwm1-03",
  "cwm1-04",
  "cwm1-05",
  "cwm1-06",
  "cwm1-07",
  "cwm1-08",
  "cwm1-09",

  // CwM 2 (13 songs)
  "cwm2-01",
  "cwm2-02",
  "cwm2-03",
  "cwm2-04",
  "cwm2-05",
  "cwm2-06",
  "cwm2-07",
  "cwm2-08",
  "cwm2-09",
  "cwm2-10",
  "cwm2-11",
  "cwm2-12",
  "cwm2-13",

  // CwM 3 (11 songs — 1 card per song)
  "cwm3-01", // Flight to Malaysia
  "cwm3-02", // 13th Floor
  "cwm3-03", // Breakfast Table (Three of Cups)
  "cwm3-09", // L2S February Concert (The World)
  "cwm3-13", // Valentine's Concert (The Magician)
  "cwm3-17", // Being Neurospicy
  "cwm3-18", // Shifting Timelines with Lightning (Eight of Wands)
  "cwm3-23", // Immigration to Lombok (Eight of Swords)
  "cwm3-27", // Kris & Sonia's Wedding
  "cwm3-28", // Finishing This Project (Six of Wands)
  "cwm3-33", // Balaji and Technomancy

  // CwM 4 (7 songs — 1 card per song)
  "cwm4-01", // Frequency (The Hermit)
  "cwm4-02", // Sanctuary (Three of Swords)
  "cwm4-07", // Resonance (Ten of Wands)
  "cwm4-11", // Attunement (Four of Swords)
  "cwm4-12", // Architects (Three of Pentacles)
  "cwm4-16", // Harmonics (Six of Pentacles)
  "cwm4-21", // Horizon (Three of Wands)
]);

const PUBLIC_SONG_OVERRIDES: Record<string, string> = {
  "cwm2-01": "Glass Palace",
  "cwm2-02": "Kingdom of Fallen Angels",
  "cwm2-03": "Fairy",
  "cwm3-01": "Malaysia",
  "cwm3-09": "Learn 2 Sing",
  "cwm3-13": "Valentine's",
  "cwm3-17": "NeuroSpicy",
  "cwm3-18": "Shifting Timelines",
  "cwm3-23": "Immigration",
  "cwm3-27": "Wedding",
  "cwm3-28": "Being",
  "cwm3-33": "Technomancy",
};

const PUBLIC_CARDS = DECK_CARDS.filter((c) => PUBLIC_CARD_IDS.has(c.id)).map(
  (c) =>
    PUBLIC_SONG_OVERRIDES[c.id]
      ? { ...c, song: PUBLIC_SONG_OVERRIDES[c.id] }
      : c
);

const ALBUM_PILL_LABEL: Record<AlbumKey, string> = {
  CWM1: "Come With Me",
  CWM2: "II: Fairytales",
  CWM3: "III: The Network (XAisle)",
  CWM4: "IV: MegaVerse 2030",
};

export function HarmonicDeckPage() {
  const [albumFilter, setAlbumFilter] = useState<AlbumFilter>("all");
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    document.title = "Come With Me · Harmonic Deck | Omega Bone";
  }, []);

  const visibleAlbums = ALBUMS.filter(
    (a) => albumFilter === "all" || a.key === albumFilter
  );

  interface LightboxItem {
    id: string;
    src: string;
    title: string;
    city?: string;
    inverted?: boolean;
  }

  const visibleLightboxItems: LightboxItem[] = (() => {
    const items: LightboxItem[] = [];
    for (const albumMeta of visibleAlbums) {
      if (albumMeta.coverSrc) {
        items.push({
          id: `cover-${albumMeta.key}`,
          src: albumMeta.coverSrc,
          title: albumMeta.title,
        });
      }
      const albumCards = PUBLIC_CARDS.filter(
        (c) => c.album === albumMeta.key && Boolean(c.src)
      ).sort((a, b) => a.order - b.order);
      for (const c of albumCards) {
        items.push({
          id: c.id,
          src: c.src!,
          title: c.song,
          city: c.album === "CWM1" ? c.subtitle : undefined,
          inverted: c.id === "cwm1-01",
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
    const nextIdx =
      (activeIndex - 1 + visibleLightboxItems.length) %
      visibleLightboxItems.length;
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
    `px-4 py-1.5 rounded-full text-xs tracking-[0.14em] uppercase transition-all cursor-pointer border ${
      selected
        ? "bg-[#f0ead8] text-[#0c0c0c] border-[#f0ead8] font-semibold"
        : "bg-transparent text-[#f0ead8]/75 border-[#f0ead8]/20 hover:border-[#f0ead8]/60 hover:text-[#f0ead8]"
    }`;

  return (
    <div className="min-h-screen bg-[#0c0c0c] text-[#f0ead8] flex flex-col">
      <SiteHeader theme="cwm" />

      <main className="flex-1 pt-28 pb-20 px-4 sm:px-8 max-w-7xl mx-auto w-full">
        {/* Header */}
        <header className="text-center mb-12">
          <img
            src={logoImg}
            alt="Omega Bone"
            className="mx-auto mb-3 h-auto opacity-90"
            style={{ width: "min(130px, 38vw)", filter: "invert(1)" }}
          />
          <h1 className="mb-2 flex justify-center">
            <span className="sr-only">Come With Me</span>
            <img
              src="/deck/cwm-title-white.png"
              alt="Come With Me"
              className="h-auto"
              style={{ width: "min(560px, 88vw)" }}
            />
          </h1>
          <p
            className="text-sm sm:text-base tracking-[0.28em] uppercase text-[#ef4444]"
            style={{ fontFamily: "'Cinzel', serif", fontWeight: 700 }}
          >
            Harmonic Deck
          </p>
        </header>

        {/* Album Filter Bar (no totals, no elemental filters) */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mb-14">
          <button
            className={pillClass(albumFilter === "all")}
            onClick={() => setAlbumFilter("all")}
          >
            All Albums
          </button>
          {ALBUMS.map((a) => (
            <button
              key={a.key}
              className={pillClass(albumFilter === a.key)}
              onClick={() => setAlbumFilter(a.key)}
            >
              {ALBUM_PILL_LABEL[a.key]}
            </button>
          ))}
        </div>

        {/* Album Sections (1 card per song, empty frames stay empty, song title only below) */}
        <div className="space-y-16">
          {visibleAlbums.map((albumMeta) => {
            const albumCards = PUBLIC_CARDS.filter(
              (c) => c.album === albumMeta.key
            ).sort((a, b) => a.order - b.order);

            if (albumCards.length === 0) return null;

            return (
              <section key={albumMeta.key}>
                <div className="pb-4 mb-8 border-b border-[#f0ead8]/15">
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
                          alt={albumMeta.title}
                          loading="lazy"
                          className="w-full h-full object-contain rounded-sm border border-[#f0ead8]/15 drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
                        />
                      </div>
                      <p className="mt-3 text-center text-sm text-[#f0ead8] font-medium">
                        {albumMeta.title}
                      </p>
                    </div>
                  )}

                  {albumCards.map((card) => {
                    const isLocked = Boolean(card.src);
                    const imgSrc = card.src || FRAME_BY_ELEMENT[card.element];
                    const isInverted = card.id === "cwm1-01";
                    const showCity = card.album === "CWM1" && Boolean(card.subtitle);

                    return (
                      <div
                        key={card.id}
                        onClick={
                          isLocked ? () => setActiveCardId(card.id) : undefined
                        }
                        className={`group flex flex-col items-center ${
                          isLocked ? "cursor-pointer" : "cursor-default"
                        }`}
                      >
                        <div
                          className={`relative w-full aspect-square flex items-center justify-center transition-transform duration-300 ${
                            isLocked ? "group-hover:scale-[1.03]" : ""
                          }`}
                        >
                          <img
                            src={imgSrc}
                            alt={card.song}
                            loading="lazy"
                            className={`w-full h-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)] ${
                              isInverted ? "rotate-180" : ""
                            }`}
                          />
                        </div>

                        <div className="mt-3 text-center">
                          <p className="text-sm text-[#f0ead8] font-medium">
                            {card.song}
                          </p>
                          {showCity && (
                            <p className="text-xs text-[#f0ead8]/55 mt-0.5">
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
      </main>

      {/* Lightbox (completed cards & album covers) */}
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
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                className="absolute left-3 sm:left-6 p-3 rounded-full text-[#f0ead8]/80 hover:text-[#f0ead8] hover:bg-white/10 transition cursor-pointer"
              >
                <ChevronLeft className="w-7 h-7" />
              </button>
              <button
                aria-label="Next"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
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
              className={`${
                zoomed
                  ? "w-[950px] max-w-none h-auto object-contain cursor-zoom-out drop-shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
                  : "w-[min(950px,90vw)] max-h-[88vh] h-auto object-contain cursor-zoom-in drop-shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
              } ${activeItem.inverted ? "rotate-180" : ""}`}
            />
            <p className="mt-3 text-center text-base sm:text-lg text-[#f0ead8] font-medium">
              {activeItem.title}
              {activeItem.city ? ` · ${activeItem.city}` : ""}
            </p>
            <p className="mt-1 text-center text-[11px] tracking-[0.18em] uppercase text-[#f0ead8]/45">
              {zoomed ? "Click image to fit screen" : "Click image to zoom in"}
            </p>
          </div>
        </div>
      )}

      <p className="bg-[#0c0a0a] text-[#f0ead8]/45 text-center text-xs py-5 border-t border-white/10">
        © QB1 Edutainment 2027
      </p>
      <Footer />
    </div>
  );
}
