import { SiteHeader } from "../components/SiteHeader";
import { Footer } from "../components/Footer";
import { Hero } from "../components/Hero";
import { StatsBar } from "../components/StatsBar";
import { About } from "../components/About";
import { LogoCarousel } from "../components/LogoCarousel";
import { Programs } from "../components/Programs";
import { WhyMusicRoom33 } from "../components/WhyMusicRoom33";
import { M33Programs } from "../components/M33Programs";
import { VideoSection } from "../components/VideoSection";
import { Testimonials } from "../components/Testimonials";
import { BlogSection } from "../components/BlogSection";
import { HomeFAQ } from "../components/HomeFAQ";
import { CTASection } from "../components/CTASection";

export function Music33Page() {
  return (
    <>
      <SiteHeader theme="light" />
      <Hero />
      <StatsBar />
      <About />
      <LogoCarousel />
      <Programs />
      <WhyMusicRoom33 />
      <M33Programs />
      <VideoSection />
      <Testimonials />
      <BlogSection />
      <HomeFAQ />
      <CTASection />
      <p className="bg-white text-gray-500 text-center text-xs py-5 border-t border-gray-100">
        © QB1 Edutainment 2027
      </p>
      <Footer />
    </>
  );
}