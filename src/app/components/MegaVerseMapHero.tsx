import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  Copy,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import initialData from "../data/megaverseLandmarks.json";

export type Point = [number, number];

export interface Landmark {
  id: string;
  name: string;
  artist?: string;
  building?: string;
  description?: string;
  subtitle?: string;
  locationHint: string;
  href: string | null;
  linkLabel: string | null;
  outlineColor?: string;
  points: Point[];
}

interface LandmarkFile {
  imageWidth: number;
  imageHeight: number;
  landmarks: Landmark[];
}

const STORAGE_KEY = "omegabone_megaverse_landmarks_v4";
const STATIC_HTML_PATHS = new Set(["/birdsong", "/BirdSong", "/cwm", "/the-frequency-score.html"]);

function isExternalHref(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
}

function canUseSetupMode(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.get("setup") === "1" || params.get("setup") === "true";
}

function getBounds(points: Point[]) {
  if (points.length === 0) {
    return { minX: 512, maxX: 512, minY: 384, maxY: 384, cx: 512, cy: 384 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

function pointsToSvgString(points: Point[]): string {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

export function MegaVerseMapHero() {
  const navigate = useNavigate();
  const mobileScrollRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const hasAutoCenteredRef = useRef(false);

  const imageWidth = initialData.imageWidth;
  const imageHeight = initialData.imageHeight;

  const [landmarks, setLandmarks] = useState<Landmark[]>(() => {
    const base = (initialData as LandmarkFile).landmarks;
    if (!import.meta.env.DEV && typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as LandmarkFile;
          if (Array.isArray(parsed.landmarks) && parsed.landmarks.length === base.length) {
            return parsed.landmarks;
          }
        }
      } catch {
        // ignore bad localStorage
      }
    }
    return base;
  });

  // Always sync HMR updates to megaverseLandmarks.json immediately in dev
  useEffect(() => {
    if (import.meta.env.DEV) {
      setLandmarks((initialData as LandmarkFile).landmarks);
    }
  }, [initialData]);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [hasInteractedMobile, setHasInteractedMobile] = useState(false);
  const [showCenterTowerBtn, setShowCenterTowerBtn] = useState(false);
  const [setupAvailable] = useState<boolean>(() => canUseSetupMode());

  const centerOnTower = useCallback((smooth = false) => {
    const el = mobileScrollRef.current;
    if (!el || typeof window === "undefined" || window.innerWidth >= 640) return;
    if (el.scrollWidth <= el.clientWidth) return;
    const targetLeft = Math.max(0, el.scrollWidth * 0.5 - el.clientWidth / 2);
    const targetTop = Math.max(0, el.scrollHeight * 0.4 - el.clientHeight / 2);
    el.scrollTo({
      left: targetLeft,
      top: targetTop,
      behavior: smooth ? "smooth" : ("instant" as ScrollBehavior),
    });
    setShowCenterTowerBtn(false);
  }, []);

  useEffect(() => {
    const run = () => {
      if (hasAutoCenteredRef.current) return;
      const el = mobileScrollRef.current;
      if (!el || window.innerWidth >= 640) return;
      if (el.scrollWidth > el.clientWidth && el.scrollHeight > el.clientHeight) {
        centerOnTower(false);
        hasAutoCenteredRef.current = true;
      }
    };
    const raf = requestAnimationFrame(run);
    const timer = window.setTimeout(run, 180);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [centerOnTower]);

  const handleMobileScroll = useCallback(() => {
    const el = mobileScrollRef.current;
    if (!el || window.innerWidth >= 640) return;
    if (hasAutoCenteredRef.current) {
      const centerLeft = el.scrollWidth * 0.5 - el.clientWidth / 2;
      const centerTop = el.scrollHeight * 0.4 - el.clientHeight / 2;
      const dist = Math.hypot(el.scrollLeft - centerLeft, el.scrollTop - centerTop);
      if (dist > 36) setHasInteractedMobile(true);
      setShowCenterTowerBtn(dist > 140);
    }
  }, []);
  const [setupMode, setSetupMode] = useState(false);
  const [selectedSetupId, setSelectedSetupId] = useState<string>(
    () => (initialData as LandmarkFile).landmarks[0]?.id ?? ""
  );
  const [cursorPoint, setCursorPoint] = useState<Point | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [panelAtBottom, setPanelAtBottom] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "local" | "error">("idle");
  const [copied, setCopied] = useState(false);

  const activeLandmark = useMemo(
    () => landmarks.find((l) => l.id === activeId) ?? null,
    [landmarks, activeId]
  );

  const selectedSetupLandmark = useMemo(
    () => landmarks.find((l) => l.id === selectedSetupId) ?? landmarks[0],
    [landmarks, selectedSetupId]
  );

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setActiveId(null);
    }, 170);
  }, [clearCloseTimer]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  const goToHref = useCallback(
    (href: string) => {
      if (isExternalHref(href)) {
        window.open(href, "_blank", "noopener,noreferrer");
      } else if (STATIC_HTML_PATHS.has(href)) {
        window.location.href = href;
      } else {
        navigate(href);
      }
    },
    [navigate]
  );

  const getSvgCoords = useCallback(
    (clientX: number, clientY: number): Point | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      const x = Math.round(((clientX - rect.left) / rect.width) * imageWidth);
      const y = Math.round(((clientY - rect.top) / rect.height) * imageHeight);
      return [
        Math.max(0, Math.min(imageWidth, x)),
        Math.max(0, Math.min(imageHeight, y)),
      ];
    },
    [imageWidth, imageHeight]
  );

  const updateSelectedPoints = useCallback(
    (updater: (prev: Point[]) => Point[]) => {
      setLandmarks((prev) =>
        prev.map((lm) =>
          lm.id === selectedSetupId ? { ...lm, points: updater(lm.points) } : lm
        )
      );
      setSaveState("idle");
    },
    [selectedSetupId]
  );

  const handleUndoPoint = useCallback(() => {
    updateSelectedPoints((pts) => pts.slice(0, -1));
  }, [updateSelectedPoints]);

  const handleClearShape = useCallback(() => {
    updateSelectedPoints(() => []);
  }, [updateSelectedPoints]);

  useEffect(() => {
    if (!setupMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSetupMode(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndoPoint();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setupMode, handleUndoPoint]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!setupMode) return;
    if (draggingIndex !== null) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    updateSelectedPoints((pts) => [...pts, pt]);
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!setupMode) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    setCursorPoint(pt);
    if (draggingIndex !== null) {
      updateSelectedPoints((pts) =>
        pts.map((existing, i) => (i === draggingIndex ? pt : existing))
      );
    }
  };

  const handleSvgMouseUp = () => {
    if (draggingIndex !== null) {
      setDraggingIndex(null);
    }
  };

  const handleSaveShapes = async () => {
    const payload: LandmarkFile = {
      imageWidth,
      imageHeight,
      landmarks,
    };
    setSaveState("saving");
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }

    try {
      const res = await fetch("/__megaverse-shapes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSaveState("saved");
        return;
      }
      setSaveState("local");
    } catch {
      setSaveState("local");
    }
  };

  const handleCopyJson = async () => {
    const payload: LandmarkFile = { imageWidth, imageHeight, landmarks };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const tooltipPosition = useMemo(() => {
    if (!activeLandmark || activeLandmark.points.length === 0) return null;
    const bounds = getBounds(activeLandmark.points);
    const centerXPercent = (bounds.cx / imageWidth) * 100;
    const topYPercent = (bounds.minY / imageHeight) * 100;
    const bottomYPercent = (bounds.maxY / imageHeight) * 100;

    // For tower floors in the center, anchor to the right of the tower so it never blocks adjacent floors
    const isTowerBand = activeLandmark.id.startsWith("tower-");
    if (isTowerBand) {
      const rightEdgePercent = (bounds.maxX / imageWidth) * 100;
      const midYPercent = (bounds.cy / imageHeight) * 100;
      return {
        left: `${Math.min(82, rightEdgePercent + 2.2)}%`,
        top: `${Math.max(12, Math.min(82, midYPercent))}%`,
        mode: "right" as const,
      };
    }

    const placeBelow = topYPercent < 24;
    const anchorY = placeBelow
      ? Math.min(86, bottomYPercent + 2)
      : Math.max(14, topYPercent - 2);
    const clampedX = Math.max(15, Math.min(85, centerXPercent));

    return {
      left: `${clampedX}%`,
      top: `${anchorY}%`,
      mode: placeBelow ? ("below" as const) : ("above" as const),
    };
  }, [activeLandmark, imageWidth, imageHeight]);

  const savedCount = useMemo(
    () => landmarks.filter((l) => l.points.length >= 3).length,
    [landmarks]
  );

  return (
    <section
      aria-label="The MegaVerse Interactive Map"
      className="relative w-full select-none"
      style={{
        background:
          "linear-gradient(180deg, #4F9EDB 0%, #7BC3F0 9%, #99D5F6 18%, #050505 42%, #050505 100%)",
      }}
    >
      {/* Pure extended tropical sky band seamlessly continuing behind the top of the map */}
      <div className="relative w-full overflow-hidden pt-14 sm:pt-11 md:pt-14 pb-2 sm:pb-4 md:pb-5 px-4 text-center">
        <div className="relative z-10 max-w-4xl mx-auto">
          <p
            className="font-bold tracking-wide text-[#FFF4CC] leading-tight"
            style={{
              fontFamily: "'Cinzel', Georgia, serif",
              fontSize: "clamp(1.05rem, 3.4vw, 3rem)",
              textShadow:
                "0 2px 10px rgba(8, 28, 48, 0.72), 0 1px 2px rgba(5, 18, 34, 0.9)",
            }}
          >
            Welcome to the MegaVerse 2030
          </p>
          <p
            className="mt-1 sm:mt-2 text-white font-semibold leading-snug tracking-wide"
            style={{
              fontFamily: "'Cinzel', Georgia, serif",
              fontSize: "clamp(0.7rem, 1.45vw, 1.25rem)",
              textShadow:
                "0 2px 8px rgba(8, 28, 48, 0.78), 0 1px 2px rgba(5, 18, 34, 0.92)",
            }}
          >
            Where Craft becomes Culture
            <br />
            &amp; Culture becomes Community
          </p>
        </div>
      </div>

      {/* Map Viewport: on mobile (<640px) framed closely on The Frequency Tower with full pan/scroll to explore; on desktop (sm+) full-width map */}
      <div className="relative w-full">
        <div
          ref={mobileScrollRef}
          onScroll={handleMobileScroll}
          className="relative w-full h-[64svh] min-h-[430px] max-h-[580px] overflow-auto sm:h-auto sm:min-h-0 sm:max-h-none sm:overflow-visible"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <div
            ref={mapContainerRef}
            className="relative w-[400vw] sm:w-full overflow-hidden"
            onClick={(e) => {
              if (!setupMode && e.target === e.currentTarget) {
                setActiveId(null);
              }
            }}
          >
            <img
              src="/images/megaverse-map.jpg"
              alt="The MegaVerse interactive map"
              width={imageWidth}
              height={imageHeight}
              draggable={false}
              onLoad={() => {
                if (!hasAutoCenteredRef.current) {
                  centerOnTower(false);
                  hasAutoCenteredRef.current = true;
                }
              }}
              className="block w-full h-auto"
              style={{
                maskImage:
                  "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.14) 2.5%, rgba(0,0,0,0.46) 5.5%, rgba(0,0,0,0.82) 8.5%, rgba(0,0,0,1) 11.5%, rgba(0,0,0,1) 100%)",
                WebkitMaskImage:
                  "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.14) 2.5%, rgba(0,0,0,0.46) 5.5%, rgba(0,0,0,0.82) 8.5%, rgba(0,0,0,1) 11.5%, rgba(0,0,0,1) 100%)",
              }}
            />

            {/* Subtle, seamless fade at the bottom of the full desktop map into the dark page canvas */}
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-x-0 bottom-0 h-[18%] z-10"
              style={{
                background:
                  "linear-gradient(180deg, rgba(5, 5, 5, 0) 0%, rgba(5, 5, 5, 0.12) 28%, rgba(5, 5, 5, 0.42) 56%, rgba(5, 5, 5, 0.80) 82%, #050505 100%)",
              }}
            />

        {/* SVG Interactive Overlay */}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${imageWidth} ${imageHeight}`}
          preserveAspectRatio="none"
          className={`absolute inset-0 w-full h-full z-20 ${
            setupMode ? "cursor-crosshair" : ""
          }`}
          onClick={handleSvgClick}
          onMouseMove={handleSvgMouseMove}
          onMouseUp={handleSvgMouseUp}
          onMouseLeave={() => {
            setCursorPoint(null);
            if (draggingIndex !== null) setDraggingIndex(null);
          }}
        >
          <defs>
            {/* Tight luminous edge glow that never washes over the building interior */}
            <filter id="megaverse-edge-glow" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.6" result="softGlow" />
              <feMerge>
                <feMergeNode in="softGlow" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* NORMAL VISITOR MODE:
              - Frequency Tower sections: crisp colored outline highlight on hover so visitors see each business floor
              - Singular buildings: 100% transparent hit zone, textbox only */}
          {!setupMode &&
            landmarks.map((lm) => {
              if (lm.points.length < 3) return null;
              const isTowerBand = lm.id.startsWith("tower-");
              const isActive = activeId === lm.id;
              const ptsStr = pointsToSvgString(lm.points);
              const strokeColor = lm.outlineColor || "#FFD84D";

              return (
                <g
                  key={lm.id}
                  role={lm.href ? "link" : "button"}
                  tabIndex={0}
                  aria-label={lm.name}
                  className="outline-none"
                  style={{ cursor: lm.href ? "pointer" : "default" }}
                  onMouseEnter={() => {
                    clearCloseTimer();
                    setActiveId(lm.id);
                  }}
                  onMouseLeave={scheduleClose}
                  onFocus={() => {
                    clearCloseTimer();
                    setActiveId(lm.id);
                  }}
                  onBlur={scheduleClose}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeId !== lm.id) {
                      setActiveId(lm.id);
                      return;
                    }
                    if (lm.href) {
                      goToHref(lm.href);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (lm.href) goToHref(lm.href);
                      else setActiveId(lm.id);
                    } else if (e.key === "Escape") {
                      setActiveId(null);
                    }
                  }}
                >
                  <polygon
                    points={ptsStr}
                    fill="transparent"
                    stroke="none"
                    style={{ pointerEvents: "fill" }}
                  />
                  {isTowerBand && (
                    <>
                      <polygon
                        points={ptsStr}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="3.4"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        filter="url(#megaverse-edge-glow)"
                        style={{
                          opacity: isActive ? 0.95 : 0,
                          transition: "opacity 160ms ease",
                          pointerEvents: "none",
                        }}
                      />
                      <polygon
                        points={ptsStr}
                        fill="none"
                        stroke="#FFFDF0"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        style={{
                          opacity: isActive ? 0.95 : 0,
                          transition: "opacity 160ms ease",
                          pointerEvents: "none",
                        }}
                      />
                    </>
                  )}
                </g>
              );
            })}

          {/* SETUP MODE OVERLAY */}
          {setupMode && (
            <g>
              {landmarks.map((lm) => {
                const isSelected = lm.id === selectedSetupId;
                if (lm.points.length < 2) return null;
                const ptsStr = pointsToSvgString(lm.points);
                const strokeColor = lm.outlineColor || "#FFE066";
                return (
                  <polygon
                    key={lm.id}
                    points={ptsStr}
                    fill="none"
                    stroke={isSelected ? strokeColor : "rgba(255, 232, 150, 0.55)"}
                    strokeWidth={isSelected ? 3 : 1.5}
                    strokeDasharray={isSelected ? undefined : "5 4"}
                    strokeLinejoin="round"
                    filter={isSelected ? "url(#megaverse-edge-glow)" : undefined}
                    style={{ pointerEvents: "none" }}
                  />
                );
              })}

              {selectedSetupLandmark &&
                selectedSetupLandmark.points.length > 0 &&
                cursorPoint &&
                draggingIndex === null && (
                  <line
                    x1={
                      selectedSetupLandmark.points[
                        selectedSetupLandmark.points.length - 1
                      ][0]
                    }
                    y1={
                      selectedSetupLandmark.points[
                        selectedSetupLandmark.points.length - 1
                      ][1]
                    }
                    x2={cursorPoint[0]}
                    y2={cursorPoint[1]}
                    stroke="#FFF2A8"
                    strokeWidth="1.8"
                    strokeDasharray="5 5"
                    style={{ pointerEvents: "none" }}
                  />
                )}

              {selectedSetupLandmark?.points.map(([x, y], idx) => (
                <g key={`${selectedSetupLandmark.id}-${idx}`}>
                  <circle
                    cx={x}
                    cy={y}
                    r={5.5}
                    fill={
                      idx === 0
                        ? "#FFFDF0"
                        : selectedSetupLandmark.outlineColor || "#D4AF37"
                    }
                    stroke="#0A0A0D"
                    strokeWidth="1.8"
                    style={{ cursor: "grab" }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setDraggingIndex(idx);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                </g>
              ))}
            </g>
          )}
        </svg>

        {/* DESKTOP FLOATING HOVER TEXTBOX (sm and up: floats right beside the hovered building) */}
        {!setupMode && activeLandmark && tooltipPosition && (
          <div
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
            style={{
              left: tooltipPosition.left,
              top: tooltipPosition.top,
              transform:
                tooltipPosition.mode === "right"
                  ? "translate(0, -50%)"
                  : tooltipPosition.mode === "below"
                  ? "translate(-50%, 0)"
                  : "translate(-50%, -100%)",
            }}
            className="hidden sm:block absolute z-30 pointer-events-auto transition-all duration-150 ease-out"
          >
            <div
              className="w-[235px] md:w-[250px] rounded-xl px-4 py-3 text-center"
              style={{
                background:
                  "linear-gradient(160deg, rgba(14, 13, 17, 0.96) 0%, rgba(7, 7, 10, 0.96) 100%)",
                border: "1px solid rgba(212, 175, 55, 0.72)",
                boxShadow:
                  "0 14px 40px rgba(0, 0, 0, 0.78), 0 0 22px rgba(212, 175, 55, 0.18), inset 0 1px 0 rgba(255, 240, 179, 0.18)",
                backdropFilter: "blur(12px)",
              }}
            >
              <h2
                className={`text-white text-sm leading-snug tracking-wide ${
                  activeLandmark.artist ? "whitespace-nowrap" : ""
                }`}
                style={{
                  fontFamily: "'Cinzel', Georgia, serif",
                  fontWeight: 700,
                }}
              >
                {activeLandmark.artist || activeLandmark.name}
              </h2>

              {activeLandmark.building && (
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F5D56E] whitespace-nowrap">
                  {activeLandmark.building}
                </p>
              )}

              {activeLandmark.description && (
                <p className="mt-1.5 text-[11.5px] text-neutral-300 leading-relaxed">
                  {activeLandmark.description}
                </p>
              )}

              {activeLandmark.href && (
                <div className="mt-2.5">
                  {isExternalHref(activeLandmark.href) ? (
                    <a
                      href={activeLandmark.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tracking-wide text-[#F5D56E] hover:text-[#FFF1B5] transition-colors underline underline-offset-4 decoration-[#D4AF37]/70 hover:decoration-[#FFF1B5]"
                      style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                    >
                      <span>{activeLandmark.linkLabel || "Explore"}</span>
                      <ArrowRight size={13} />
                    </a>
                  ) : STATIC_HTML_PATHS.has(activeLandmark.href) ? (
                    <a
                      href={activeLandmark.href}
                      className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tracking-wide text-[#F5D56E] hover:text-[#FFF1B5] transition-colors underline underline-offset-4 decoration-[#D4AF37]/70 hover:decoration-[#FFF1B5]"
                      style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                    >
                      <span>{activeLandmark.linkLabel || "Explore"}</span>
                      <ArrowRight size={13} />
                    </a>
                  ) : (
                    <Link
                      to={activeLandmark.href}
                      className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tracking-wide text-[#F5D56E] hover:text-[#FFF1B5] transition-colors underline underline-offset-4 decoration-[#D4AF37]/70 hover:decoration-[#FFF1B5]"
                      style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                    >
                      <span>{activeLandmark.linkLabel || "Explore"}</span>
                      <ArrowRight size={13} />
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TEMPORARY SETUP MODE TOGGLE (corner button, visible only in dev or ?setup=1) */}
        {setupAvailable && (
          <div
            className={`fixed left-4 z-[90] ${
              panelAtBottom ? "bottom-4" : "top-4"
            }`}
          >
            {!setupMode ? (
              <button
                type="button"
                onClick={() => {
                  setActiveId(null);
                  setSetupMode(true);
                }}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-all hover:bg-neutral-900 cursor-pointer"
                style={{
                  background: "rgba(0, 0, 0, 0.92)",
                  color: "#F5D56E",
                  border: "1px solid rgba(212, 175, 55, 0.65)",
                  boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Pencil size={13} />
                <span>Setup Mode</span>
              </button>
            ) : (
              <div
                className="w-[330px] max-w-[calc(100vw-2rem)] rounded-xl p-4 text-left"
                style={{
                  background: "rgba(10, 10, 14, 0.96)",
                  color: "#F4EFE2",
                  border: "1px solid rgba(212, 175, 55, 0.7)",
                  boxShadow:
                    "0 16px 42px rgba(0,0,0,0.72), 0 0 22px rgba(212, 175, 55, 0.16)",
                  backdropFilter: "blur(12px)",
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Pencil size={14} className="text-[#F5D56E]" />
                    <span
                      className="text-xs font-bold uppercase tracking-widest text-[#F5D56E]"
                      style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                    >
                      Setup Mode ({savedCount}/{landmarks.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title={panelAtBottom ? "Move panel to top" : "Move panel to bottom"}
                      onClick={() => setPanelAtBottom((v) => !v)}
                      className="rounded-md p-1.5 text-[#D8CBA8] hover:bg-white/10 cursor-pointer"
                    >
                      <ArrowUpDown size={14} />
                    </button>
                    <button
                      type="button"
                      title="Exit Setup Mode"
                      onClick={() => setSetupMode(false)}
                      className="rounded-md p-1.5 text-[#D8CBA8] hover:bg-white/10 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                <label className="block text-[11px] uppercase tracking-wider text-[#B8AE97] mb-1">
                  Building / Tower Section
                </label>
                <select
                  value={selectedSetupId}
                  onChange={(e) => {
                    setSelectedSetupId(e.target.value);
                    setSaveState("idle");
                  }}
                  className="w-full rounded-lg px-3 py-2 text-xs text-[#F4EFE2] outline-none mb-2"
                  style={{
                    background: "#191720",
                    border: "1px solid rgba(212, 175, 55, 0.45)",
                  }}
                >
                  {landmarks.map((lm, i) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.points.length >= 3 ? "✓ " : "○ "}
                      {i + 1}. {lm.name}
                    </option>
                  ))}
                </select>

                {selectedSetupLandmark && (
                  <p className="text-[11px] text-[#C8BEAA] mb-3 leading-relaxed">
                    <span className="text-[#F5D56E]">Where:</span>{" "}
                    {selectedSetupLandmark.locationHint} ·{" "}
                    <span>{selectedSetupLandmark.points.length} points</span>
                    <br />
                    Click around the building to add points, drag dots to adjust, or Clear to redraw.
                  </p>
                )}

                <div className="flex flex-wrap gap-2 mb-3">
                  <button
                    type="button"
                    onClick={handleUndoPoint}
                    disabled={!selectedSetupLandmark?.points.length}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs bg-white/10 text-[#F4EFE2] hover:bg-white/15 disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={handleClearShape}
                    disabled={!selectedSetupLandmark?.points.length}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs bg-white/10 text-[#FCA5A5] hover:bg-red-500/20 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs bg-white/10 text-[#F4EFE2] hover:bg-white/15 cursor-pointer"
                  >
                    {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    {copied ? "Copied" : "Copy JSON"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSaveShapes}
                  disabled={saveState === "saving"}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer transition-all hover:brightness-110"
                  style={{
                    background:
                      "linear-gradient(135deg, #F5D56E 0%, #D4AF37 55%, #B88B22 100%)",
                    color: "#110D06",
                    fontFamily: "'Cinzel', Georgia, serif",
                  }}
                >
                  <Save size={14} />
                  <span>
                    {saveState === "saving"
                      ? "Saving..."
                      : saveState === "saved"
                      ? "Saved to Site Files"
                      : "Save Shapes"}
                  </span>
                </button>

                {saveState === "saved" && (
                  <p className="mt-2 text-[11px] text-emerald-400 text-center">
                    Shapes recorded automatically in megaverseLandmarks.json.
                  </p>
                )}
                {saveState === "local" && (
                  <p className="mt-2 text-[11px] text-amber-300 text-center">
                    Saved in this browser. Click Copy JSON to send me the shapes.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
          </div>
        </div>

        {/* Mobile-only top sky seam & bottom dark fade pinned cleanly to the scrollable map viewport */}
        <div
          aria-hidden="true"
          className="sm:hidden pointer-events-none absolute inset-x-0 top-0 h-8 z-20"
          style={{
            background:
              "linear-gradient(180deg, rgba(153, 213, 246, 0.9) 0%, rgba(153, 213, 246, 0) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="sm:hidden pointer-events-none absolute inset-x-0 bottom-0 h-16 z-20"
          style={{
            background:
              "linear-gradient(180deg, rgba(5, 5, 5, 0) 0%, rgba(5, 5, 5, 0.45) 55%, #050505 100%)",
          }}
        />

        {/* Mobile-only subtle explore hint (fades away once user pans or taps) */}
        {!hasInteractedMobile && !activeLandmark && !setupMode && (
          <div className="sm:hidden pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center">
            <span
              className="rounded-full px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F6E7B8]"
              style={{
                background: "rgba(8, 8, 12, 0.78)",
                border: "1px solid rgba(212, 175, 55, 0.45)",
                backdropFilter: "blur(8px)",
              }}
            >
              Tap a floor &middot; Swipe map to explore
            </span>
          </div>
        )}

        {/* Mobile-only quick recenter button when user has scrolled away from the Tower */}
        {showCenterTowerBtn && !setupMode && (
          <button
            type="button"
            onClick={() => centerOnTower(true)}
            className="sm:hidden absolute right-3 bottom-3 z-30 rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#F6E7B8] cursor-pointer"
            style={{
              background: "rgba(8, 8, 12, 0.88)",
              border: "1px solid rgba(212, 175, 55, 0.6)",
              backdropFilter: "blur(8px)",
            }}
          >
            Center Tower
          </button>
        )}
      </div>

      {/* MOBILE COMPACT TAPPED TEXTBOX (docked cleanly below the map so it never clips or covers buildings) */}
      {!setupMode && activeLandmark && (
        <div className="sm:hidden px-4 -mt-3 pb-3 relative z-30">
          <div
            className="relative mx-auto max-w-[260px] rounded-xl px-4 py-2.5 text-center"
            style={{
              background:
                "linear-gradient(160deg, rgba(14, 13, 17, 0.97) 0%, rgba(7, 7, 10, 0.97) 100%)",
              border: "1px solid rgba(212, 175, 55, 0.72)",
              boxShadow:
                "0 10px 28px rgba(0, 0, 0, 0.8), 0 0 18px rgba(212, 175, 55, 0.16)",
              backdropFilter: "blur(10px)",
            }}
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setActiveId(null)}
              className="absolute top-1.5 right-1.5 p-1 text-neutral-400 hover:text-white"
            >
              <X size={12} />
            </button>

            <h2
              className="text-white text-xs leading-snug tracking-wide pr-3"
              style={{
                fontFamily: "'Cinzel', Georgia, serif",
                fontWeight: 700,
              }}
            >
              {activeLandmark.artist || activeLandmark.name}
            </h2>

            {activeLandmark.building && (
              <p className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#F5D56E]">
                {activeLandmark.building}
              </p>
            )}

            {activeLandmark.description && (
              <p className="mt-1.5 text-[11px] text-neutral-300 leading-snug">
                {activeLandmark.description}
              </p>
            )}

            {activeLandmark.href && (
              <div className="mt-2">
                {isExternalHref(activeLandmark.href) ? (
                  <a
                    href={activeLandmark.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold tracking-wide text-[#F5D56E] underline underline-offset-4 decoration-[#D4AF37]/70"
                    style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                  >
                    <span>{activeLandmark.linkLabel || "Explore"}</span>
                    <ArrowRight size={12} />
                  </a>
                ) : STATIC_HTML_PATHS.has(activeLandmark.href) ? (
                  <a
                    href={activeLandmark.href}
                    className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold tracking-wide text-[#F5D56E] underline underline-offset-4 decoration-[#D4AF37]/70"
                    style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                  >
                    <span>{activeLandmark.linkLabel || "Explore"}</span>
                    <ArrowRight size={12} />
                  </a>
                ) : (
                  <Link
                    to={activeLandmark.href}
                    className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold tracking-wide text-[#F5D56E] underline underline-offset-4 decoration-[#D4AF37]/70"
                    style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                  >
                    <span>{activeLandmark.linkLabel || "Explore"}</span>
                    <ArrowRight size={12} />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
