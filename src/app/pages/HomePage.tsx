import { useEffect } from "react";
import { Link } from "react-router";
import { SiteHeader } from "../components/SiteHeader";
import { MegaVerseMapHero } from "../components/MegaVerseMapHero";
import { Footer } from "../components/Footer";

const BOOK_CALL_URL = "https://calendar.app.google/Y83p7Rf5idJkdzKc6";
const BANDCAMP_SUBSCRIBE_URL = "https://omegabone.bandcamp.com/subscribe";

const cinzelStyle = { fontFamily: "'Cinzel', Georgia, serif" };
const sansStyle = { fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" };
const goldButtonStyle = {
  background: "linear-gradient(135deg, #F5D56E 0%, #D4AF37 55%, #B88B22 100%)",
  color: "#0D0A04",
  boxShadow: "0 10px 30px rgba(212, 175, 55, 0.25)",
};

export function HomePage() {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Omega Bone | Your Voice is Your Birthright";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  return (
    <div
      className="min-h-screen bg-[#050505] text-white antialiased selection:bg-[#D4AF37] selection:text-black overflow-x-hidden"
      style={sansStyle}
    >
      {/* Floating Black Hamburger with White Lines & White Menu Text */}
      <SiteHeader theme="black" />

      <main>
        {/* Interactive MegaVerse Map Hero */}
        <MegaVerseMapHero />

        {/* Birthright Hero Statement (clean, subtle transition from map hero into obsidian canvas) */}
        <section
          className="relative overflow-hidden border-b border-white/10"
          style={{
            background: "linear-gradient(180deg, #050505 0%, #030304 45%, #000000 100%)",
          }}
        >
          {/* Whisper-soft centered gold ambient glow */}
          <div
            className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 w-[680px] h-[260px] rounded-full blur-3xl"
            style={{ background: "radial-gradient(ellipse at center, rgba(212, 175, 55, 0.09) 0%, transparent 72%)" }}
          />

          <div className="relative max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 pt-8 sm:pt-20 pb-14 sm:pb-28 lg:pb-32 text-center">
            <p className="text-[11px] sm:text-sm font-bold tracking-[0.18em] sm:tracking-[0.22em] uppercase text-[#F5D56E] mb-4 sm:mb-6">
              OMEGA BONE | VOCAL MASTERY, MUSIC EDUCATION &amp; LIVE PRODUCTION
            </p>

            <h1
              className="font-bold text-[#F6E7B8] leading-tight tracking-wide sm:whitespace-nowrap mx-auto"
              style={{
                ...cinzelStyle,
                fontSize: "clamp(1.65rem, 4.6vw, 4.25rem)",
              }}
            >
              Your Voice is Your Birthright
            </h1>

            <p className="mt-5 sm:mt-8 text-[15px] sm:text-xl text-neutral-300 leading-relaxed max-w-3xl mx-auto">
              Your voice is not the obstacle. It is the answer. Whether you are raising a creative child, finding your singing voice, commanding a room as a founder, or building a live concert from scratch, you do not need permission to create.
            </p>

            <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-xl font-bold text-white leading-relaxed max-w-3xl mx-auto">
              You need the tools to turn your vision into reality.
            </p>

            <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4">
              <div className="w-full sm:w-auto flex flex-col items-center">
                <a
                  href={BOOK_CALL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto font-bold text-sm sm:text-base px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl transition-all hover:brightness-110 text-center"
                  style={goldButtonStyle}
                >
                  Book Your Free 20-Minute Frequency Call
                </a>
                <span className="mt-2 text-xs text-neutral-400">
                  Private. Twenty minutes. No pitch you have to sit through.
                </span>
              </div>

              <a
                href="#four-paths"
                className="w-full sm:w-auto sm:self-start border border-[#D4AF37]/50 hover:border-[#F5D56E] text-[#F6E7B8] font-semibold text-sm sm:text-base px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl hover:bg-[#D4AF37]/10 transition-all text-center"
              >
                Explore the Four Paths
              </a>
            </div>
          </div>
        </section>

        {/* Section 1: From Interference to Signal */}
        <section id="interference-to-signal" className="py-14 sm:py-24 bg-[#0D0D0D] border-b border-white/10">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-center">
              {/* Left Column: Narrative */}
              <div className="lg:col-span-6 space-y-6">
                <h2
                  className="text-3xl sm:text-4xl font-bold text-white leading-tight"
                  style={cinzelStyle}
                >
                  From Interference to Signal
                </h2>
                <p className="text-neutral-300 text-base sm:text-lg leading-relaxed">
                  Too many people are conditioned to hold back. Children are trained to obey and blend in rather than imagine. Adults are told singing is a rare genetic gift they either have or lack. Founders are coached to flatten their voices until they sound like everyone else in the room. Artists are taught to wait for a label or an institution to validate their work before they treat it as real.
                </p>
                <p className="text-white font-semibold text-lg">
                  We clear the interference first so your real voice can lead:
                </p>
              </div>

              {/* Right Column: 5 Signal Outcomes (Gold badges) */}
              <div className="lg:col-span-6">
                <div className="bg-[#121212] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl">
                  <div className="flex items-start gap-4">
                    <span className="mt-1 flex-shrink-0 w-6 h-6 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37] text-[#F5D56E] flex items-center justify-center text-xs font-bold">
                      1
                    </span>
                    <p className="text-neutral-100 text-base sm:text-lg leading-snug">
                      <strong className="text-white">The idea lands the first time</strong>, at the exact weight you feel it.
                    </p>
                  </div>

                  <div className="flex items-start gap-4">
                    <span className="mt-1 flex-shrink-0 w-6 h-6 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37] text-[#F5D56E] flex items-center justify-center text-xs font-bold">
                      2
                    </span>
                    <p className="text-neutral-100 text-base sm:text-lg leading-snug">
                      <strong className="text-white">You say less, and the room leans in.</strong>
                    </p>
                  </div>

                  <div className="flex items-start gap-4">
                    <span className="mt-1 flex-shrink-0 w-6 h-6 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37] text-[#F5D56E] flex items-center justify-center text-xs font-bold">
                      3
                    </span>
                    <p className="text-neutral-100 text-base sm:text-lg leading-snug">
                      <strong className="text-white">Your voice steadies</strong> precisely when the stakes rise.
                    </p>
                  </div>

                  <div className="flex items-start gap-4">
                    <span className="mt-1 flex-shrink-0 w-6 h-6 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37] text-[#F5D56E] flex items-center justify-center text-xs font-bold">
                      4
                    </span>
                    <p className="text-neutral-100 text-base sm:text-lg leading-snug">
                      <strong className="text-white">The instrument is prepared</strong> before you ever walk onto the stage or into the meeting.
                    </p>
                  </div>

                  <div className="flex items-start gap-4">
                    <span className="mt-1 flex-shrink-0 w-6 h-6 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37] text-[#F5D56E] flex items-center justify-center text-xs font-bold">
                      5
                    </span>
                    <p className="text-neutral-100 text-base sm:text-lg leading-snug">
                      <strong className="text-white">The room hears authority</strong>, because that is what you transmit.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: In Their Own Words */}
        <section id="testimonials" className="py-14 sm:py-24 bg-black border-b border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
            <div className="max-w-3xl mb-9 sm:mb-14">
              <h2
                className="text-3xl sm:text-4xl font-bold text-white"
                style={cinzelStyle}
              >
                In Their Own Words
              </h2>
              <p className="mt-4 text-neutral-300 text-base sm:text-lg">
                Watch real sessions, before-and-after breakthroughs, and live concert performances directly from the studio and stage.
              </p>
            </div>

            <div className="space-y-8">
              {/* Row 1: Before & After Progress (2 Equal Cards) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-7 items-stretch">
                {/* Video 1 */}
                <div className="bg-[#121212] border border-white/10 hover:border-[#DC2626] rounded-2xl overflow-hidden flex flex-col transition-all">
                  <div className="relative aspect-video bg-black border-b border-white/10">
                    <iframe
                      src="https://www.youtube-nocookie.com/embed/krmhkmh5RCg"
                      title="Antoine Riendeau Before and After One Lesson"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <div className="p-6 flex-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#DC2626]">
                      Single-Session Breakthrough
                    </span>
                    <h3 className="mt-1.5 text-lg font-bold text-white">
                      Antoine Riendeau | Before and After One Lesson
                    </h3>
                    <p className="mt-2.5 text-sm text-neutral-300 leading-relaxed">
                      Watch how clearing vocal interference transforms an original song in a single session.
                    </p>
                  </div>
                </div>

                {/* Video 2 */}
                <div className="bg-[#121212] border border-white/10 hover:border-[#DC2626] rounded-2xl overflow-hidden flex flex-col transition-all">
                  <div className="relative aspect-video bg-black border-b border-white/10">
                    <iframe
                      src="https://www.youtube-nocookie.com/embed/BYebiVHmbeo"
                      title="Chris Carlson Before and After One Month"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <div className="p-6 flex-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#DC2626]">
                      30-Day Transformation
                    </span>
                    <h3 className="mt-1.5 text-lg font-bold text-white">
                      Chris Carlson | Before and After One Month
                    </h3>
                    <p className="mt-2.5 text-sm text-neutral-300 leading-relaxed">
                      Thirty days of focused vocal mechanics, breath support, and delivery.
                    </p>
                  </div>
                </div>
              </div>

              {/* Row 2: Program Stories (3 Equal-Size Cards on Same Row) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
                {/* Video 3: Sreynan L2S */}
                <div className="bg-[#121212] border border-white/10 hover:border-purple-500/70 rounded-2xl overflow-hidden flex flex-col transition-all h-full">
                  <div className="relative aspect-video bg-black border-b border-white/10">
                    <iframe
                      src="https://www.youtube-nocookie.com/embed/utxT5mi7Ayw"
                      title="Sreynan Pheap Learn2Sing"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <div className="p-6 flex-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
                      Learn2Sing
                    </span>
                    <h3 className="mt-1.5 text-lg font-bold text-white">
                      Sreynan Pheap | Learn2Sing
                    </h3>
                    <p className="mt-2.5 text-sm text-neutral-300 leading-relaxed">
                      Replacing hesitation with pitch control, resonance, and vocal freedom.
                    </p>
                  </div>
                </div>

                {/* Video 4: Antoine VME */}
                <div className="bg-[#121212] border border-white/10 hover:border-emerald-500/70 rounded-2xl overflow-hidden flex flex-col transition-all h-full">
                  <div className="relative aspect-video bg-black border-b border-white/10">
                    <iframe
                      src="https://www.youtube-nocookie.com/embed/NbGd446DLSU"
                      title="Antoine Riendeau Vocal Mastery for Entrepreneurs"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <div className="p-6 flex-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Vocal Mastery for Entrepreneurs
                    </span>
                    <h3 className="mt-1.5 text-lg font-bold text-white">
                      Antoine Riendeau | Vocal Mastery for Entrepreneurs
                    </h3>
                    <p className="mt-2.5 text-sm text-neutral-300 leading-relaxed">
                      Moving from self-conscious delivery to commanding stage presence and live readiness.
                    </p>
                  </div>
                </div>

                {/* Video 5: Ira LRCS */}
                <div className="bg-[#121212] border border-white/10 hover:border-[#DC2626] rounded-2xl overflow-hidden flex flex-col transition-all h-full">
                  <div className="relative aspect-video bg-black border-b border-white/10">
                    <iframe
                      src="https://www.youtube-nocookie.com/embed/7F9h-MDxm-E"
                      title="Ira Sergeeva Live Room Concert Series"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <div className="p-6 flex-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#DC2626]">
                      Live Room Concert Series (LRCS)
                    </span>
                    <h3 className="mt-1.5 text-lg font-bold text-white">
                      Ira Sergeeva | Live Room Concert Series
                    </h3>
                    <p className="mt-2.5 text-sm text-neutral-200 italic leading-relaxed">
                      &ldquo;Within this class, within the past six weeks, my voice has definitely improved.&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Four Paths to Reclaim Your Voice */}
        <section id="four-paths" className="py-14 sm:py-24 bg-[#0D0D0D] border-b border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
            <div className="max-w-3xl mb-9 sm:mb-14">
              <h2
                className="text-3xl sm:text-4xl font-bold text-white"
                style={cinzelStyle}
              >
                Four Paths to Reclaim Your Voice
              </h2>
              <p className="mt-4 text-neutral-300 text-base sm:text-lg">
                Each program confronts a specific barrier to human potential and equips you with practical, repeatable mastery.
              </p>
            </div>

            {/* Equal-Height 2x2 Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
              {/* Card 1: MusicRoom 33 (Dodger Blue Schoolhouse) */}
              <div className="bg-[#121212] border border-white/10 hover:border-[#1E90FF]/70 rounded-2xl p-7 sm:p-9 flex flex-col justify-between transition-all">
                <div>
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-[#1E90FF]/15 border border-[#1E90FF]/35 flex items-center justify-center text-[#1E90FF]">
                      <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 10L12 3l9 7" />
                        <path d="M5 10v10h14V10" />
                        <path d="M10 20v-5h4v5" />
                        <circle cx="12" cy="7.5" r="1" fill="currentColor" />
                      </svg>
                    </div>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#1E90FF] bg-[#1E90FF]/12 px-3 py-1.5 rounded-full">
                      Unlocking Imagination
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold text-white" style={cinzelStyle}>
                    MusicRoom 33
                  </h3>
                  <p className="mt-4 text-neutral-300 text-base leading-relaxed">
                    Education should develop a child&apos;s individual potential, not train every child to think, behave, and create alike. Built on 25 years of international music education experience, MusicRoom 33 takes young artists from hesitant beginners to confident performers on a real stage in 90 days.
                  </p>
                  <p className="mt-4 text-sm text-neutral-400">
                    <strong className="text-neutral-200">Focus:</strong> Breath control, pitch accuracy, songwriting, and stage confidence.
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-white/10">
                  <Link
                    to="/Music_Room_33"
                    className="inline-flex items-center justify-center w-full sm:w-auto bg-[#1E90FF] hover:bg-[#3EA0FF] text-white font-semibold text-sm px-6 py-3.5 rounded-xl transition-colors"
                  >
                    Explore MusicRoom 33 &rarr;
                  </Link>
                </div>
              </div>

              {/* Card 2: Learn2Sing (Purple Microphone) */}
              <div className="bg-[#121212] border border-white/10 hover:border-purple-500/60 rounded-2xl p-7 sm:p-9 flex flex-col justify-between transition-all">
                <div>
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
                      <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="9" y="2" width="6" height="11" rx="3" />
                        <path d="M5 10a7 7 0 0 0 14 0" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                      </svg>
                    </div>
                    <span className="text-xs font-bold uppercase tracking-widest text-purple-400 bg-purple-500/10 px-3 py-1.5 rounded-full">
                      Awakening Expression
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold text-white" style={cinzelStyle}>
                    Learn2Sing
                  </h3>
                  <p className="mt-4 text-neutral-300 text-base leading-relaxed">
                    Somewhere along the way, someone convinced you that singing was a talent you either had or did not have. Singing is a mechanical skill that can be developed. Learn2Sing breaks down vocal technique into clear, repeatable steps so you can sing with ease, range, and control.
                  </p>
                  <p className="mt-4 text-sm text-neutral-400">
                    <strong className="text-neutral-200">Focus:</strong> Custom warmups, vocal mechanics, diction, and emotional delivery.
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-white/10">
                  <Link
                    to="/Learn_2_Sing"
                    className="inline-flex items-center justify-center w-full sm:w-auto bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm px-6 py-3.5 rounded-xl transition-colors"
                  >
                    Start with Learn2Sing &rarr;
                  </Link>
                </div>
              </div>

              {/* Card 3: Vocal Mastery for Entrepreneurs (Green Queen Chess Piece) */}
              <div className="bg-[#121212] border border-white/10 hover:border-emerald-500/60 rounded-2xl p-7 sm:p-9 flex flex-col justify-between transition-all">
                <div>
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="5" cy="6" r="1.2" fill="currentColor" />
                        <circle cx="12" cy="4.5" r="1.2" fill="currentColor" />
                        <circle cx="19" cy="6" r="1.2" fill="currentColor" />
                        <path d="M5.5 7.5L8 15h8l2.5-7.5L15 11l-3-5-3 5-3.5-3.5z" />
                        <path d="M7 18h10" />
                        <path d="M6 21h12" />
                      </svg>
                    </div>
                    <span className="text-xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-full">
                      Claiming Authority
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold text-white" style={cinzelStyle}>
                    Vocal Mastery for Entrepreneurs
                  </h3>
                  <p className="mt-4 text-neutral-300 text-base leading-relaxed">
                    Too many founders are taught to sound &ldquo;professional&rdquo; instead of learning to sound like themselves. Your authentic voice is one of your greatest competitive advantages. Whether you are pitching investors, leading a team, or speaking on stage, this method builds vocal presence that holds any room.
                  </p>
                  <p className="mt-4 text-sm text-neutral-400">
                    <strong className="text-neutral-200">Focus:</strong> Speaking-voice mechanics under pressure, pacing, and persuasive storytelling.
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-white/10">
                  <Link
                    to="/Vocal_Mastery"
                    className="inline-flex items-center justify-center w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm px-6 py-3.5 rounded-xl transition-colors"
                  >
                    Explore Vocal Mastery for Entrepreneurs &rarr;
                  </Link>
                </div>
              </div>

              {/* Card 4: The Frequency Tower (Red Lighthouse) */}
              <div className="bg-[#121212] border border-white/10 hover:border-[#DC2626] rounded-2xl p-7 sm:p-9 flex flex-col justify-between transition-all">
                <div>
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-[#DC2626]">
                      <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2l3 3H9l3-3z" />
                        <rect x="9.5" y="5" width="5" height="3.5" />
                        <path d="M9.5 8.5L8 21h8l-1.5-12.5" />
                        <line x1="6" y1="21" x2="18" y2="21" />
                        <line x1="3" y1="6.5" x2="6.5" y2="6.5" />
                        <line x1="17.5" y1="6.5" x2="21" y2="6.5" />
                      </svg>
                    </div>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#DC2626] bg-red-500/10 px-3 py-1.5 rounded-full">
                      Building Creative Freedom
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold text-white" style={cinzelStyle}>
                    The Frequency Tower
                  </h3>
                  <p className="mt-4 text-neutral-300 text-base leading-relaxed">
                    You do not need a record label, an institution, or anyone else&apos;s permission to create meaningful art. You need the craft of songwriting, arrangement, and vocal production, backed by a team of musicians, engineers, and producers to bring your record and live show to life.
                  </p>
                  <p className="mt-4 text-sm text-neutral-400">
                    <strong className="text-neutral-200">Focus:</strong> Complete creative sovereignty, studio production, and live concert execution.
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-white/10">
                  <Link
                    to="/frequency"
                    className="inline-flex items-center justify-center w-full sm:w-auto bg-[#DC2626] hover:bg-[#EF4444] text-white font-semibold text-sm px-6 py-3.5 rounded-xl transition-colors"
                  >
                    Enter The Frequency Tower &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: The MegaVerse in 2030 (Topaz & Gold accents) */}
        <section id="megaverse-2030" className="relative overflow-hidden py-14 sm:py-24 bg-black border-b border-white/10">
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[280px] rounded-full blur-3xl"
            style={{ background: "radial-gradient(ellipse at center, rgba(20, 184, 166, 0.14) 0%, rgba(212, 175, 55, 0.08) 50%, transparent 75%)" }}
          />
          <div className="relative max-w-5xl mx-auto px-5 sm:px-6 lg:px-8 text-center">
            <h2
              className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F6E7B8] leading-tight"
              style={cinzelStyle}
            >
              The MegaVerse in 2030
            </h2>
            <p className="mt-6 text-neutral-300 text-base sm:text-lg leading-relaxed max-w-3xl mx-auto">
              Our educational programs are the practical application of the philosophy behind our creative work. Across four concept albums (Come With Me), companion comics, a novel, and an interactive game, we trace the journey from creative suppression to liberation through education and manifestation, building toward a living community rooted in Craft, Culture, and Community.
            </p>
            <div className="mt-9">
              <a
                href={BANDCAMP_SUBSCRIBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center font-bold text-base px-8 py-4 rounded-xl transition-all hover:brightness-110"
                style={goldButtonStyle}
              >
                Join the 4-Year Patron Circle on Bandcamp &rarr;
              </a>
            </div>
          </div>
        </section>
        {/* Conversion Callout (Gold accents) */}
        <section className="py-14 sm:py-20 bg-[#0D0D0D] border-b border-white/10">
          <div className="max-w-5xl mx-auto px-5 sm:px-6 lg:px-8 text-center">
            <h2 className="text-3xl sm:text-4xl font-bold text-[#F6E7B8]" style={cinzelStyle}>
              Ready to Clear the Interference?
            </h2>
            <p className="mt-4 text-neutral-300 text-base sm:text-lg max-w-2xl mx-auto">
              Whether you are starting with five minutes a day or preparing for a live stage, your next room is waiting.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href={BOOK_CALL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto font-bold text-base px-8 py-4 rounded-xl transition-all hover:brightness-110 text-center"
                style={goldButtonStyle}
              >
                Book Your Free 20-Minute Frequency Call
              </a>

              <a
                href="/the-frequency-score.html"
                className="w-full sm:w-auto border border-[#D4AF37]/50 hover:border-[#F5D56E] text-[#F6E7B8] font-semibold text-base px-8 py-4 rounded-xl hover:bg-[#D4AF37]/10 transition-all text-center"
              >
                Take the Frequency Score Assessment
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Site Footer from omegabone.com with Bandcamp and The Frequency Score added */}
      <Footer includeBandcampAndScore />
    </div>
  );
}
