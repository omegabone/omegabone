import { useEffect } from "react";
import { Link } from "react-router";
import { SiteHeader } from "../components/SiteHeader";
import { Footer } from "../components/Footer";

const cinzelStyle = { fontFamily: "'Cinzel', Georgia, serif" };
const sansStyle = { fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" };

const LEGAL_LINKS = [
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Terms of Service", to: "/terms" },
  { label: "Cookie Policy", to: "/cookies" },
  { label: "Disclaimer", to: "/disclaimer" },
];

export function TermsOfServicePage() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Terms of Service | Omega Bone";
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div
      className="min-h-screen bg-[#050505] text-white antialiased selection:bg-[#D4AF37] selection:text-black"
      style={sansStyle}
    >
      <SiteHeader theme="black" />

      <main className="pt-28 sm:pt-32 pb-24 px-5 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#F5D56E] mb-3">
              Legal
            </p>
            <h1
              className="font-bold text-[#F6E7B8] leading-tight"
              style={{ ...cinzelStyle, fontSize: "clamp(2rem, 4.5vw, 3.1rem)" }}
            >
              Terms of Service
            </h1>
            <p className="mt-3 text-sm text-neutral-400">
              Last updated: January 2027
            </p>

            <nav aria-label="Legal pages" className="mt-6 flex flex-wrap justify-center gap-2">
              {LEGAL_LINKS.map((item) => {
                const active = item.to === "/terms";
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-colors ${
                      active
                        ? "bg-[#D4AF37] text-black"
                        : "border border-white/15 text-neutral-300 hover:border-[#D4AF37]/60 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="bg-[#121212] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-10 space-y-8 text-neutral-300 leading-relaxed shadow-2xl">
            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                1. Acceptance of Terms
              </h2>
              <p>
                By using omegabone.com or enrolling in any Omega Bone coaching program, workshop, course, or music release, you agree to these Terms of Service. If you do not agree, do not use this site or its services.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                2. Programs and Sessions
              </h2>
              <p>
                We offer private coaching, group programs, live workshops, digital training materials, and music releases. Live sessions are subject to availability and must be scheduled in advance. We may reschedule a session with reasonable notice when necessary.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                3. Payments, Rescheduling, and Refunds
              </h2>
              <p>
                Pricing and payment terms are stated at checkout or in your program agreement. Please give at least 48 hours notice to reschedule a live session. Refund requests are reviewed on a case-by-case basis; digital downloads and already-delivered sessions are non-refundable unless required by law.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                4. Intellectual Property
              </h2>
              <p>
                All content on omegabone.com, including music, lyrics, artwork, tarot cards, videos, training exercises, and written materials, belongs to Omega Bone and is protected by copyright. You may not copy, redistribute, resell, or publicly repost any material without prior written permission.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                5. Limitation of Liability
              </h2>
              <p>
                Vocal progress depends on individual practice and participation. We do not guarantee specific vocal, performance, or business outcomes. To the fullest extent permitted by law, Omega Bone is not liable for indirect, incidental, or consequential damages arising from use of this site or its programs.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                6. Governing Law
              </h2>
              <p>
                These terms are governed by the laws of the State of California, without regard to conflict-of-law rules. Any dispute will be resolved in the appropriate courts of California.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                7. Contact
              </h2>
              <p>
                Questions about these terms? Email{" "}
                <a href="mailto:singer@omegabone.com" className="text-[#F5D56E] underline hover:text-white">
                  singer@omegabone.com
                </a>.
              </p>
            </section>
          </div>
        </div>
      </main>

      <p className="bg-[#050505] text-neutral-500 text-center text-xs py-5 border-t border-white/10">
        © QB1 Edutainment 2027
      </p>
      <Footer includeBandcampAndScore />
    </div>
  );
}
