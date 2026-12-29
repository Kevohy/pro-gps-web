import { SiteHeader } from "@/components/site-header";
import { Hero } from "@/components/hero";
import { StatsBar } from "@/components/stats-bar";
import { WhoWeAre } from "@/components/who-we-are";
import { WhatWeDeliver } from "@/components/what-we-deliver";
import { ForVehicleOwners } from "@/components/for-vehicle-owners";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <Hero />
        <StatsBar />
        <WhoWeAre />
        <ForVehicleOwners />
        <WhatWeDeliver />
      </main>
      <SiteFooter />
      <BackToTop />
    </>
  );
}
