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

export function DisclaimerPage() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Disclaimer | Omega Bone";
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
              Disclaimer
            </h1>
            <p className="mt-3 text-sm text-neutral-400">
              Last updated: January 2027
            </p>

            <nav aria-label="Legal pages" className="mt-6 flex flex-wrap justify-center gap-2">
              {LEGAL_LINKS.map((item) => {
                const active = item.to === "/disclaimer";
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
                1. Educational Purpose and Individual Results
              </h2>
              <p>
                All coaching, courses, warmups, and resources provided by Omega Bone are for educational and creative training purposes. Every voice is different, and results depend on consistent practice. We do not guarantee specific vocal, performance, or business results.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                2. Student Testimonials
              </h2>
              <p>
                Testimonials and before-and-after recordings on omegabone.com are real student experiences. They illustrate what is possible with focused work and are not a guarantee of identical outcomes.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                3. Not Medical Advice
              </h2>
              <p>
                Nothing on this website is medical, clinical, or speech-pathology advice. If you experience pain, persistent hoarseness, or vocal injury, consult a licensed physician or laryngologist before continuing vocal training.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                4. External Links
              </h2>
              <p>
                This site includes links to external platforms for booking, payments, videos, and music releases. We do not control those third-party sites and are not responsible for their content or privacy practices.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                5. Accuracy and Updates
              </h2>
              <p>
                We work to keep all information on omegabone.com accurate and current, but program details, schedules, and pricing may change without notice.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                6. Contact
              </h2>
              <p>
                Questions about this disclaimer? Email{" "}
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
