import { Hero } from "@/components/hero";
import { About } from "@/components/about";
import { Solutions } from "@/components/solutions";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";

export default function HomePage() {
  return (
    <>
      <main>
        <Hero />
        <About />
        <Solutions />
      </main>
      <SiteFooter />
      <BackToTop />
    </>
  );
}
