import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import initialData from "../data/megaverseLandmarks.json";
import {
  FREQUENCY_INTRO_CUES,
  FREQUENCY_INTRO_DURATION,
  type FrequencyIntroCue,
} from "../data/frequencyIntroCues";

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

const STATIC_HTML_PATHS = new Set([
  "/birdsong",
  "/BirdSong",
  "/cwm",
  "/frequency_score.html",
]);

function isExternalHref(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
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

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function MegaVerseMapHero() {
  const navigate = useNavigate();
  const sectionRef = useRef<HTMLElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const imageWidth = initialData.imageWidth;
  const imageHeight = initialData.imageHeight;
  const landmarks = useMemo(
    () => (initialData as LandmarkFile).landmarks,
    []
  );

  // Hover/click interactive landmark (overrides speech highlight card while user hovers)
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Audio & choreography playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(FREQUENCY_INTRO_DURATION);
  const userPausedRef = useRef(false);
  const isMapInViewRef = useRef(true);

  // Parallax state: pointer [-1..1] and scroll [0..1]
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [scrollProgress, setScrollProgress] = useState(0);

  // Track scroll parallax smoothly
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = sectionRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const progress = Math.max(
          -0.25,
          Math.min(1, -rect.top / Math.max(1, rect.height))
        );
        setScrollProgress(progress);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Attempt automatic playback on mount; if blocked by browser autoplay policy,
  // run a silent visual tour and unlock audio on the very first user gesture.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    let cancelled = false;
    const tryAutoPlay = async () => {
      try {
        audio.volume = 0.92;
        await audio.play();
        if (!cancelled) {
          setIsPlaying(true);
          setAutoplayBlocked(false);
        }
      } catch {
        if (!cancelled) {
          setAutoplayBlocked(true);
          setIsPlaying(false);
        }
      }
    };

    tryAutoPlay();

    const unlockOnGesture = async () => {
      if (!audioRef.current) return;
      if (audioRef.current.paused && !userPausedRef.current && isMapInViewRef.current) {
        try {
          audioRef.current.currentTime = currentTimeRef.current;
          await audioRef.current.play();
          setIsPlaying(true);
          setAutoplayBlocked(false);
        } catch {
          // wait for explicit play button click
        }
      }
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
    };

    window.addEventListener("pointerdown", unlockOnGesture, { once: true });
    window.addEventListener("keydown", unlockOnGesture, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop/pause the speech loop when the visitor scrolls away from the map or leaves the tab;
  // resume when they look back at the map (unless they manually paused).
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const pauseForAway = () => {
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        audio.pause();
        setIsPlaying(false);
      }
    };

    const resumeIfEligible = async () => {
      const audio = audioRef.current;
      if (
        audio &&
        audio.paused &&
        !userPausedRef.current &&
        isMapInViewRef.current &&
        document.visibilityState === "visible"
      ) {
        try {
          await audio.play();
          setIsPlaying(true);
          setAutoplayBlocked(false);
        } catch {
          // browser still requires gesture
        }
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const inView = entry.isIntersecting && entry.intersectionRatio >= 0.15;
        isMapInViewRef.current = inView;
        if (!inView) {
          pauseForAway();
        } else {
          resumeIfEligible();
        }
      },
      { threshold: [0, 0.15, 0.35] }
    );

    observer.observe(el);

    const onVisibility = () => {
      if (document.visibilityState !== "visible") {
        pauseForAway();
      } else {
        resumeIfEligible();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const currentTimeRef = useRef(0);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  // Silent visual clock fallback while autoplay is blocked so buildings still tour & highlight automatically
  useEffect(() => {
    if (isPlaying || !autoplayBlocked) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (isMapInViewRef.current) {
        setCurrentTime((prev) => {
          const next = prev + dt;
          if (next >= FREQUENCY_INTRO_DURATION) {
            return 0;
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, autoplayBlocked]);

  // Sync currentTime smoothly with playing audio via rAF
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const sync = () => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  const activeCue: FrequencyIntroCue | null = useMemo(() => {
    return (
      FREQUENCY_INTRO_CUES.find(
        (c) => currentTime >= c.start && currentTime < c.end
      ) ?? FREQUENCY_INTRO_CUES[0]
    );
  }, [currentTime]);

  const highlightedIds = useMemo(() => {
    if (hoveredId) return new Set([hoveredId]);
    if (activeCue) return new Set(activeCue.landmarkIds);
    return new Set<string>();
  }, [hoveredId, activeCue]);

  const activeLandmark = useMemo(() => {
    if (hoveredId) {
      return landmarks.find((l) => l.id === hoveredId) ?? null;
    }
    if (activeCue) {
      return landmarks.find((l) => l.id === activeCue.primaryLandmarkId) ?? null;
    }
    return null;
  }, [hoveredId, activeCue, landmarks]);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredId(null);
    }, 180);
  }, [clearCloseTimer]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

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

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      userPausedRef.current = true;
      audio.pause();
      setIsPlaying(false);
    } else {
      userPausedRef.current = false;
      if (autoplayBlocked) {
        audio.currentTime = currentTime;
      }
      try {
        await audio.play();
        setIsPlaying(true);
        setAutoplayBlocked(false);
      } catch {
        setAutoplayBlocked(true);
      }
    }
  };

  const handleReplay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    userPausedRef.current = false;
    audio.currentTime = 0;
    setCurrentTime(0);
    try {
      await audio.play();
      setIsPlaying(true);
      setAutoplayBlocked(false);
    } catch {
      setAutoplayBlocked(true);
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  };

  const seekTo = (timeSec: number) => {
    const clamped = Math.max(0, Math.min(duration, timeSec));
    setCurrentTime(clamped);
    if (audioRef.current) {
      audioRef.current.currentTime = clamped;
    }
  };

  // Tooltip / focus card position in map percentage coordinates
  const focusCardPosition = useMemo(() => {
    if (!activeLandmark || activeLandmark.points.length === 0) return null;
    const bounds = getBounds(activeLandmark.points);
    const cx = (bounds.cx / imageWidth) * 100;
    const topY = (bounds.minY / imageHeight) * 100;
    const botY = (bounds.maxY / imageHeight) * 100;

    if (activeLandmark.id.startsWith("tower-")) {
      const rightEdge = (bounds.maxX / imageWidth) * 100;
      return {
        left: `${Math.min(78, rightEdge + 2.5)}%`,
        top: `${Math.max(18, Math.min(62, (bounds.cy / imageHeight) * 100))}%`,
        mode: "right" as const,
      };
    }

    const placeBelow = topY < 28;
    const anchorY = placeBelow
      ? Math.min(78, botY + 3)
      : Math.max(16, topY - 3);
    const clampedX = Math.max(18, Math.min(82, cx));
    return {
      left: `${clampedX}%`,
      top: `${anchorY}%`,
      mode: placeBelow ? ("below" as const) : ("above" as const),
    };
  }, [activeLandmark, imageWidth, imageHeight]);

  // Compute cinematic parallax transforms for the 3 depth layers
  // Layer 0 (Map screen): gently pans toward the active building + responds to mouse/scroll
  const mapCameraOffset = useMemo(() => {
    const targetX = activeCue ? (512 - activeCue.focusX) / 512 : 0; // -1..1
    const targetY = activeCue ? (384 - activeCue.focusY) / 384 : 0;
    const panX = targetX * 2.2 - pointer.x * 1.1;
    const panY = targetY * 1.8 - pointer.y * 0.9 + scrollProgress * 3.5;
    const scale = activeCue ? 1.055 : 1.02;
    return { panX, panY, scale };
  }, [activeCue, pointer, scrollProgress]);

  // Layer 1 (Omega on stage): mid-foreground parallax
  const omegaTransform = useMemo(() => {
    const tx = pointer.x * 1.25;
    const ty = pointer.y * 0.7 - scrollProgress * 18;
    return `translate3d(${tx}%, ${ty}px, 0)`;
  }, [pointer, scrollProgress]);

  // Layer 2 (Theater proscenium curtains & audience): foreground parallax
  const frameTransform = useMemo(() => {
    const tx = pointer.x * 0.65;
    const ty = scrollProgress * 6;
    return `translate3d(${tx}%, ${ty}px, 0)`;
  }, [pointer, scrollProgress]);

  const progressPct = Math.min(100, (currentTime / Math.max(1, duration)) * 100);

  return (
    <section
      ref={sectionRef}
      aria-label="The MegaVerse Interactive Hermit Stage"
      className="relative w-full overflow-hidden bg-[#050505] select-none"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        setPointer({ x: nx, y: ny });
      }}
      onMouseLeave={() => setPointer({ x: 0, y: 0 })}
    >
      {/* Hidden Audio Element for Frequency Speech Intro (loops while viewing map) */}
      <audio
        ref={audioRef}
        src="/audio/frequency-intro.mp3"
        loop
        preload="auto"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
      />

      {/* Top Theatrical Title Banner */}
      <div
        className="relative z-30 w-full pt-14 sm:pt-10 pb-3 sm:pb-4 px-4 text-center"
        style={{
          background:
            "linear-gradient(180deg, #160707 0%, #1d0909 65%, #120606 100%)",
        }}
      >
        <p
          className="font-bold tracking-wide text-[#FFF4CC] leading-tight"
          style={{
            fontFamily: "'Cinzel', Georgia, serif",
            fontSize: "clamp(1.15rem, 3.3vw, 2.85rem)",
            textShadow:
              "0 2px 14px rgba(0, 0, 0, 0.85), 0 0 28px rgba(212, 175, 55, 0.25)",
          }}
        >
          Welcome to the MegaVerse 2030
        </p>
        <p
          className="mt-1 text-[#F4E6C8]/90 font-semibold leading-snug tracking-wide"
          style={{
            fontFamily: "'Cinzel', Georgia, serif",
            fontSize: "clamp(0.72rem, 1.35vw, 1.12rem)",
          }}
        >
          Where Craft becomes Culture &amp; Culture becomes Community
        </p>
      </div>

      {/* Main 3-Layer Parallax Hermit Theater Stage (full-bleed edge-to-edge on desktop, unchanged on mobile) */}
      <div className="relative w-full">
        <div
          className="relative w-full overflow-hidden"
          style={{ aspectRatio: "1664 / 1800" }}
        >
          {/* LAYER 0 (DEEPEST): Interactive MegaVerse Map inside the Theater Screen */}
          {/* Screen cutout in hermit-theater-frame.webp: left 11.06%, top 15.56%, width 77.76%, height 55.89% */}
          <div
            className="absolute z-10 overflow-hidden bg-[#06121C]"
            style={{
              left: "10.8%",
              top: "15.2%",
              width: "78.4%",
              height: "56.6%",
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setHoveredId(null);
            }}
          >
            <div
              className="relative w-full h-full will-change-transform"
              style={{
                transform: `translate3d(${mapCameraOffset.panX}%, ${mapCameraOffset.panY}%, 0) scale(${mapCameraOffset.scale})`,
                transition: "transform 900ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <img
                src="/images/megaverse-map.jpg"
                alt="The MegaVerse interactive map"
                width={imageWidth}
                height={imageHeight}
                draggable={false}
                className="block w-full h-full object-cover"
              />

              {/* SVG Interactive Building Highlights & Spotlight Mask */}
              <svg
                viewBox={`0 0 ${imageWidth} ${imageHeight}`}
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full z-20"
              >
                <defs>
                  <filter
                    id="hermit-building-glow"
                    x="-25%"
                    y="-25%"
                    width="150%"
                    height="150%"
                  >
                    <feGaussianBlur
                      in="SourceGraphic"
                      stdDeviation="5"
                      result="blur1"
                    />
                    <feGaussianBlur
                      in="SourceGraphic"
                      stdDeviation="12"
                      result="blur2"
                    />
                    <feMerge>
                      <feMergeNode in="blur2" />
                      <feMergeNode in="blur1" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>

                  {/* Spotlight mask: softly dims non-focused areas when a building is highlighted */}
                  <mask id="hermit-spotlight-mask">
                    <rect
                      x="0"
                      y="0"
                      width={imageWidth}
                      height={imageHeight}
                      fill="white"
                    />
                    {landmarks.map((lm) => {
                      if (
                        !highlightedIds.has(lm.id) ||
                        lm.points.length < 3
                      ) {
                        return null;
                      }
                      return (
                        <polygon
                          key={`mask-${lm.id}`}
                          points={pointsToSvgString(lm.points)}
                          fill="black"
                        />
                      );
                    })}
                  </mask>
                </defs>

                {/* Subtle theatrical dim outside the active building */}
                {highlightedIds.size > 0 && (
                  <rect
                    x="0"
                    y="0"
                    width={imageWidth}
                    height={imageHeight}
                    fill="rgba(4, 6, 12, 0.42)"
                    mask="url(#hermit-spotlight-mask)"
                    style={{
                      pointerEvents: "none",
                      transition: "opacity 450ms ease",
                    }}
                  />
                )}

                {/* Building interactive polygons + luminous speech-synced highlights */}
                {landmarks.map((lm) => {
                  if (lm.points.length < 3) return null;
                  const isHighlighted = highlightedIds.has(lm.id);
                  const ptsStr = pointsToSvgString(lm.points);
                  const strokeColor =
                    lm.outlineColor ||
                    activeCue?.accentColor ||
                    "#FFD84D";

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
                        setHoveredId(lm.id);
                      }}
                      onMouseLeave={scheduleClose}
                      onFocus={() => {
                        clearCloseTimer();
                        setHoveredId(lm.id);
                      }}
                      onBlur={scheduleClose}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (hoveredId !== lm.id) {
                          setHoveredId(lm.id);
                          return;
                        }
                        if (lm.href) goToHref(lm.href);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          if (lm.href) goToHref(lm.href);
                          else setHoveredId(lm.id);
                        } else if (e.key === "Escape") {
                          setHoveredId(null);
                        }
                      }}
                    >
                      <polygon
                        points={ptsStr}
                        fill={
                          isHighlighted
                            ? `${strokeColor}26`
                            : "transparent"
                        }
                        stroke="none"
                        style={{
                          pointerEvents: "fill",
                          transition: "fill 380ms ease",
                        }}
                      />
                      <polygon
                        points={ptsStr}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={isHighlighted ? 4.2 : 0}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        filter="url(#hermit-building-glow)"
                        style={{
                          opacity: isHighlighted ? 0.96 : 0,
                          transition: "opacity 380ms ease",
                          pointerEvents: "none",
                        }}
                      />
                      <polygon
                        points={ptsStr}
                        fill="none"
                        stroke="#FFFDF0"
                        strokeWidth={isHighlighted ? 1.5 : 0}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        style={{
                          opacity: isHighlighted ? 0.95 : 0,
                          transition: "opacity 380ms ease",
                          pointerEvents: "none",
                        }}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Floating Focus Card beside the highlighted building (desktop/tablet) */}
              {activeLandmark && focusCardPosition && (
                <div
                  onMouseEnter={clearCloseTimer}
                  onMouseLeave={scheduleClose}
                  style={{
                    left: focusCardPosition.left,
                    top: focusCardPosition.top,
                    transform:
                      focusCardPosition.mode === "right"
                        ? "translate(0, -50%)"
                        : focusCardPosition.mode === "below"
                        ? "translate(-50%, 0)"
                        : "translate(-50%, -100%)",
                  }}
                  className="hidden sm:block absolute z-30 pointer-events-auto transition-all duration-500 ease-out"
                >
                  <div
                    className="w-[230px] md:w-[260px] rounded-xl px-4 py-3 text-center"
                    style={{
                      background:
                        "linear-gradient(160deg, rgba(14, 13, 17, 0.94) 0%, rgba(7, 7, 10, 0.95) 100%)",
                      border: `1px solid ${
                        hoveredId
                          ? "rgba(212, 175, 55, 0.78)"
                          : activeCue?.accentColor || "rgba(212, 175, 55, 0.78)"
                      }`,
                      boxShadow:
                        "0 14px 40px rgba(0, 0, 0, 0.8), 0 0 24px rgba(212, 175, 55, 0.22)",
                      backdropFilter: "blur(12px)",
                    }}
                  >
                    <h2
                      className="text-white text-xs md:text-sm leading-snug tracking-wide"
                      style={{
                        fontFamily: "'Cinzel', Georgia, serif",
                        fontWeight: 700,
                      }}
                    >
                      {!hoveredId && activeCue
                        ? activeCue.title
                        : activeLandmark.artist || activeLandmark.name}
                    </h2>

                    {hoveredId && activeLandmark.building && (
                      <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F5D56E]">
                        {activeLandmark.building}
                      </p>
                    )}

                    <p className="mt-1 text-[11px] md:text-xs text-[#F5D56E] font-medium leading-snug">
                      {!hoveredId && activeCue
                        ? activeCue.focus
                        : activeLandmark.description || activeLandmark.subtitle}
                    </p>

                    {activeLandmark.href && (
                      <div className="mt-2">
                        {isExternalHref(activeLandmark.href) ? (
                          <a
                            href={activeLandmark.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#FFF1B5] hover:text-white underline underline-offset-4 decoration-[#D4AF37]/70"
                            style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                          >
                            <span>{activeLandmark.linkLabel || "Explore"}</span>
                            <ArrowRight size={12} />
                          </a>
                        ) : STATIC_HTML_PATHS.has(activeLandmark.href) ? (
                          <a
                            href={activeLandmark.href}
                            className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#FFF1B5] hover:text-white underline underline-offset-4 decoration-[#D4AF37]/70"
                            style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                          >
                            <span>{activeLandmark.linkLabel || "Explore"}</span>
                            <ArrowRight size={12} />
                          </a>
                        ) : (
                          <Link
                            to={activeLandmark.href}
                            className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#FFF1B5] hover:text-white underline underline-offset-4 decoration-[#D4AF37]/70"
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
            </div>
          </div>

          {/* LAYER 2 (PROSCENIUM FRAME): Crimson Velvet Curtains, Spotlights, Wooden Stage & Audience */}
          <img
            src="/images/hermit-theater-frame.webp"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 z-20 w-full h-full object-fill will-change-transform"
            style={{
              transform: frameTransform,
              transition: "transform 180ms ease-out",
            }}
          />

          {/* Soft Warm Spotlight Pool on Stage under Omega */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-20 rounded-full"
            style={{
              left: "56%",
              top: "74%",
              width: "21%",
              height: "9%",
              background:
                "radial-gradient(ellipse at center, rgba(255, 232, 160, 0.34) 0%, rgba(255, 214, 110, 0.12) 55%, transparent 75%)",
              filter: "blur(6px)",
              transform: omegaTransform,
              transition: "transform 180ms ease-out",
            }}
          />

          {/* LAYER 1 (MID-FOREGROUND PARALLAX): Omega Bone & Upright Mic Stand from The Hermit Card */}
          <img
            src="/images/hermit-omega-stage.webp"
            alt="Omega Bone on stage presenting the MegaVerse"
            draggable={false}
            className="pointer-events-none absolute z-30 will-change-transform"
            style={{
              left: "55.8%",
              top: "46.5%",
              width: "19.4%",
              height: "auto",
              filter:
                "drop-shadow(0 12px 18px rgba(0, 0, 0, 0.65)) drop-shadow(0 0 12px rgba(245, 213, 110, 0.16))",
              transform: omegaTransform,
              transition: "transform 180ms ease-out",
            }}
          />

          {/* Unmute / Hear Frequency Intro CTA Pill if browser blocked unmuted autoplay */}
          {autoplayBlocked && !isPlaying && (
            <button
              type="button"
              onClick={togglePlay}
              className="absolute z-40 left-1/2 -translate-x-1/2 bottom-[18%] sm:bottom-[15%] inline-flex items-center gap-2.5 rounded-full px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-bold tracking-wider uppercase cursor-pointer transition-transform hover:scale-105 active:scale-95"
              style={{
                background:
                  "linear-gradient(135deg, #F5D56E 0%, #D4AF37 55%, #B88B22 100%)",
                color: "#0D0A04",
                boxShadow:
                  "0 10px 32px rgba(0,0,0,0.75), 0 0 26px rgba(245,213,110,0.45)",
                fontFamily: "'Cinzel', Georgia, serif",
              }}
            >
              <Play size={15} fill="currentColor" />
              <span>Play Frequency Intro</span>
            </button>
          )}

          {/* Subtle Bottom Fade into the Obsidian Page Canvas */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[14%] z-30"
            style={{
              background:
                "linear-gradient(180deg, rgba(5,5,5,0) 0%, rgba(5,5,5,0.62) 60%, #050505 100%)",
            }}
          />
        </div>

        {/* Live Speech Caption + Active Building Focus + Audio Control Dock */}
        <div className="relative z-40 -mt-3 sm:-mt-6 px-4 pb-6 max-w-4xl mx-auto">
          <div
            className="rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4"
            style={{
              background:
                "linear-gradient(180deg, rgba(18, 14, 16, 0.94) 0%, rgba(9, 9, 12, 0.96) 100%)",
              border: "1px solid rgba(212, 175, 55, 0.45)",
              boxShadow:
                "0 16px 40px rgba(0,0,0,0.75), 0 0 24px rgba(212,175,55,0.12)",
              backdropFilter: "blur(12px)",
            }}
          >
            {/* Active Speech Line & Building Focus */}
            {activeCue && (
              <div className="text-center mb-3">
                <p
                  className="text-xs sm:text-sm font-bold uppercase tracking-[0.16em]"
                  style={{
                    color: activeCue.accentColor,
                    fontFamily: "'Cinzel', Georgia, serif",
                  }}
                >
                  {activeCue.title}
                </p>
                <p className="text-[11px] sm:text-xs text-[#F5D56E]/85 mt-0.5">
                  {activeCue.focus}
                </p>
                <p className="mt-1.5 text-sm sm:text-base italic text-white/95 leading-snug">
                  &ldquo;{activeCue.lyric}&rdquo;
                </p>
              </div>
            )}

            {/* Audio Controls & Building Chapter Scrubber */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause Frequency intro" : "Play Frequency intro"}
                className="flex items-center justify-center w-9 h-9 rounded-full shrink-0 cursor-pointer transition-transform hover:scale-105"
                style={{
                  background:
                    "linear-gradient(135deg, #F5D56E 0%, #D4AF37 60%, #B88B22 100%)",
                  color: "#0D0A04",
                }}
              >
                {isPlaying ? (
                  <Pause size={16} fill="currentColor" />
                ) : (
                  <Play size={16} fill="currentColor" className="ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={handleReplay}
                aria-label="Replay Frequency intro"
                className="flex items-center justify-center w-8 h-8 rounded-full shrink-0 text-[#F5D56E] hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw size={15} />
              </button>

              {/* Interactive Progress Bar with Building Cue Markers */}
              <div className="relative flex-1 flex items-center">
                <div
                  role="slider"
                  aria-label="Frequency intro timeline"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(currentTime)}
                  tabIndex={0}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = (e.clientX - rect.left) / rect.width;
                    seekTo(pct * duration);
                  }}
                  className="relative w-full h-2 rounded-full bg-white/15 cursor-pointer overflow-visible"
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${progressPct}%`,
                      background:
                        "linear-gradient(90deg, #D4AF37 0%, #FFF1B5 100%)",
                    }}
                  />
                  {/* Building cue dots */}
                  {FREQUENCY_INTRO_CUES.map((cue) => (
                    <span
                      key={cue.id}
                      title={`${cue.title} (${formatTime(cue.start)})`}
                      className="hidden sm:block absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full pointer-events-none"
                      style={{
                        left: `${(cue.start / Math.max(1, duration)) * 100}%`,
                        backgroundColor:
                          activeCue?.id === cue.id
                            ? "#FFFFFF"
                            : "rgba(245, 213, 110, 0.55)",
                      }}
                    />
                  ))}
                </div>
              </div>

              <span className="text-[11px] font-mono text-neutral-300 tabular-nums shrink-0">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute" : "Mute"}
                className="flex items-center justify-center w-8 h-8 rounded-full shrink-0 text-[#F5D56E] hover:bg-white/10 cursor-pointer"
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
