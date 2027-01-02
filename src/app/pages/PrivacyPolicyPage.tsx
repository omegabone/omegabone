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

export function PrivacyPolicyPage() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Privacy Policy | Omega Bone";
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
              Privacy Policy
            </h1>
            <p className="mt-3 text-sm text-neutral-400">
              Last updated: January 2027
            </p>

            <nav aria-label="Legal pages" className="mt-6 flex flex-wrap justify-center gap-2">
              {LEGAL_LINKS.map((item) => {
                const active = item.to === "/privacy";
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
                1. Who We Are
              </h2>
              <p>
                Omega Bone (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) operates omegabone.com and its programs, including Vocal Mastery for Entrepreneurs, Learn2Sing, MusicRoom 33, The Frequency Series, and Come With Me releases. This policy explains what information we collect, how we use it, and your rights.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                2. Information We Collect
              </h2>
              <p>We may collect the following information when you use this site or work with us:</p>
              <ul className="list-disc pl-6 space-y-1.5 mt-3 text-neutral-300">
                <li>Your name, email address, and message details when you submit a contact, booking, or resource form</li>
                <li>Booking and scheduling details when you reserve a call, lesson, or workshop</li>
                <li>Basic site analytics such as page views, browser type, and device information</li>
              </ul>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                3. How We Use Your Information
              </h2>
              <p>We use your information to:</p>
              <ul className="list-disc pl-6 space-y-1.5 mt-3 text-neutral-300">
                <li>Respond to messages, schedule sessions, and deliver courses or digital downloads</li>
                <li>Send updates or newsletters you explicitly opted into</li>
                <li>Maintain site performance and security</li>
                <li>Meet legal and tax obligations</li>
              </ul>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                4. Data Sharing
              </h2>
              <p>
                We do not sell, rent, or trade your personal information. We only share data with trusted infrastructure providers needed to run this site and deliver services (such as hosting, scheduling, payment processors, and email delivery), and only to the extent needed for those functions.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                5. Data Retention
              </h2>
              <p>
                We keep personal information only for as long as needed to provide the services you requested, maintain business records, or comply with the law.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                6. Your Rights
              </h2>
              <p>
                You may request access to, correction of, or deletion of your personal information at any time, and you may unsubscribe from emails with one click. To make a request, email{" "}
                <a href="mailto:singer@omegabone.com" className="text-[#F5D56E] underline hover:text-white">
                  singer@omegabone.com
                </a>.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg sm:text-xl font-bold mb-3" style={cinzelStyle}>
                7. Contact
              </h2>
              <p>
                Questions about this Privacy Policy? Email{" "}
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
