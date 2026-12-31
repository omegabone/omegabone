import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "The MegaVerse",          href: "/" },
  { label: "About",                  href: "/about" },
  { label: "Professional Experience", href: "/Professional_Experience" },
  { label: "Vocal Mastery for Entrepreneurs", href: "/Vocal_Mastery" },
  { label: "Learn 2 Sing",           href: "/Learn_2_Sing" },
  { label: "Music Room 33",          href: "/Music_Room_33" },
  { label: "The Frequency Series",   href: "/frequency" },
  { label: "The Frequency Score",    href: "/the-frequency-score.html" },
  { label: "Come with Me",           href: "/Come_with_Me" },
  { label: "Warm Ups",               href: "/frequencyseries/practice" },
];

type Theme = "light" | "dark" | "cwm" | "black";

/*
  SiteHeader — the single, consistent header used across every page on the
  site. Deliberately minimal: a small logo (links home) and a hamburger
  menu, both floating with no background bar, revealing every other page.
  Replaces the old set of per-page bespoke navbars (AboutNavbar,
  Music33Navbar, L2CNavbar, L2SingNavbar, Navbar).

  `theme` picks icon/logo coloring so the header reads correctly against
  each page's own palette: "light" (default) for light-background pages —
  dark logo/icon; "dark" for dark-background pages (e.g. the warmup
  portals) — white logo/icon on a subtle glass button; "cwm" for the
  Come with Me / Frequency brand (black/red/gold) — bright red button and
  dropdown with gold text, no divider lines, extra spacing between items.

  `topOffsetPx` shifts the whole floating header down, for the same kind
  of page: it has its own sticky top bar for in-page section links, so our
  hamburger is pushed below it instead of overlapping those links.

  Padding/margin here are set via inline `style`, not Tailwind classes.
  Some pages (e.g. Frequency) scope a `* { margin: 0; padding: 0 }` reset
  under their own root class, which — being equal specificity and mounted
  later in the DOM — wins over Tailwind's utility classes and silently
  crushes the header's spacing. Inline styles can't be overridden that way.
*/
export function SiteHeader({
  theme = "light",
  topOffsetPx = 0,
}: {
  theme?: Theme;
  topOffsetPx?: number;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const isDark = theme === "dark";
  const isCwm = theme === "cwm";
  const isBlack = theme === "black";

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  return (
    <>
      <div
        className="fixed left-0 right-0 z-[100] pointer-events-none"
        style={{ top: topOffsetPx }}
      >
        <div
          className="max-w-7xl h-14 sm:h-16 flex items-center justify-end"
          style={{ marginLeft: "auto", marginRight: "auto", paddingLeft: 20, paddingRight: 20 }}
        >
          <button
            onClick={() => setIsOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={isOpen}
            className={`pointer-events-auto rounded-full backdrop-blur-md transition-colors cursor-pointer ${
              isBlack
                ? "bg-black text-white border border-white/25 hover:bg-neutral-900 shadow-lg shadow-black/50"
                : isCwm
                ? "bg-[#ef4444] text-[#f0ead8] hover:bg-[#dc2626]"
                : isDark
                ? "bg-white/10 text-white hover:bg-white/20"
                : "bg-black/5 text-gray-800 hover:bg-black/10"
            }`}
            style={{ padding: 8 }}
          >
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-[95] bg-black/30"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div
            className={`fixed right-0 z-[100] w-full sm:w-80 shadow-xl sm:rounded-bl-lg overflow-hidden ${
              isBlack
                ? "bg-black border-l border-b border-white/15"
                : isCwm
                ? "bg-[#ef4444]"
                : "bg-white"
            }`}
            style={{ top: topOffsetPx + 56 }}
          >
            <nav aria-label="Site navigation">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsOpen(false)}
                  className={
                    isBlack
                      ? "block text-sm text-white hover:bg-white/10 transition-colors border-b border-white/10 last:border-0"
                      : isCwm
                      ? "block text-sm text-[#D5BF86] hover:bg-black/10 transition-colors"
                      : "block px-6 py-4 text-sm text-gray-800 hover:bg-gray-50 hover:text-[#1a56db] transition-colors border-b border-gray-100 last:border-0"
                  }
                  style={
                    isBlack
                      ? { fontWeight: 600, fontFamily: "'Cinzel', serif", letterSpacing: "0.04em", paddingLeft: 24, paddingRight: 24, paddingTop: 18, paddingBottom: 18 }
                      : isCwm
                      ? { fontWeight: 600, fontFamily: "'Cinzel', serif", letterSpacing: "0.04em", paddingLeft: 24, paddingRight: 24, paddingTop: 20, paddingBottom: 20 }
                      : { fontWeight: 600 }
                  }
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
        </>
      )}
    </>
  );
}
