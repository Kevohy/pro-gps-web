import { PhotoCards, type PhotoCard } from "@/components/photo-cards";

const cards: PhotoCard[] = [
  {
    title: "GPS Trackers",
    text: "Real-time 4G/2G GPS tracking, route playback, and geofence alerts for fleets and personal cars.",
    cta: "Explore Hardware",
    href: "/gps-trackers",
    image: "/deliver/trackers.webp",
    focus: "object-[85%_35%]",
  },
  {
    title: "GPS Tracking Platform",
    text: "Manage fleets in real time via web and mobile apps, with open APIs for seamless third-party integration.",
    cta: "Explore Platform",
    href: "/gps-supplier#tracking-platform",
    image: "/deliver/platform-full.webp",
    focus: "object-[100%_50%]",
  },
  {
    title: "IoT SIM Card",
    text: "Pre-configured multi-network data plans engineered for stable, cross-border GPS connectivity worldwide.",
    cta: "Explore SIM Plans",
    href: "/iot-sim-card",
    image: "/deliver/sim.webp",
    focus: "object-[88%_50%]",
  },
];

/** The three things Protrack sells to businesses. */
export function WhatWeDeliver() {
  return (
    <section
      aria-labelledby="deliver-title"
      className="bg-white py-6 sm:py-7 lg:py-9"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <p className="font-semibold text-brand-dark">What We Deliver</p>
        <h2
          id="deliver-title"
          className="mt-1 text-balance text-[1.7rem] font-semibold leading-tight text-ink sm:text-4xl xl:text-[2.6rem]"
        >
          Complete GPS Hardware, Platform & B2B Services
        </h2>
        <PhotoCards cards={cards} />
      </div>
    </section>
  );
}
