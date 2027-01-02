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

export function CookiePolicyPage() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Cookie Policy | Omega Bone";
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
              Cookie Policy
            </h1>
            <p className="mt-3 text-sm text-neutral-400">
              Last updated: January 2027
            </p>

            <nav aria-label="Legal pages" className="mt-6 flex flex-wrap justify-center gap-2">
              {LEGAL_LINKS.map((item) => {
                const active = item.to === "/cookies";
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
                1. What Are Cookies?
              </h2>
              <p>
                Cookies and local browser storage are small files saved on your device when you visit a website. They help pages load properly and remember basic preferences.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                2. How We Use Cookies
              </h2>
              <p>We use cookies and local storage to:</p>
              <ul className="list-disc pl-6 space-y-1.5 mt-3 text-neutral-300">
                <li>Keep interactive features working properly (such as practice tools and audio playback preferences)</li>
                <li>Measure site performance and understand which pages visitors use</li>
                <li>Remember your settings between visits</li>
              </ul>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                3. Types of Cookies We Use
              </h2>
              <ul className="list-disc pl-6 space-y-1.5 mt-3 text-neutral-300">
                <li><strong className="text-white">Essential cookies:</strong> Required for core navigation and page features.</li>
                <li><strong className="text-white">Analytics cookies:</strong> Privacy-focused site speed and traffic metrics.</li>
                <li><strong className="text-white">Preference storage:</strong> Saves local choices such as warmup streaks or audio state.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                4. Managing Cookies
              </h2>
              <p>
                You can block or clear cookies anytime in your browser settings. Disabling essential storage may affect interactive tools on the site.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                5. Third-Party Embeds
              </h2>
              <p>
                Embedded videos (such as YouTube) and external booking or payment links may set their own cookies under their respective privacy policies.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                6. Contact
              </h2>
              <p>
                Questions about cookies? Email{" "}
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
