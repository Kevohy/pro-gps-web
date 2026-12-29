import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HeroSlider } from "@/components/hero-slider";
import { TrackingPanels } from "@/components/tracking-panels";

type SlideProps = {
  title: string;
  tags?: { label: string; href: string }[];
  accent: string;
  body: string;
  cta: { label: string; href: string };
  bg: string;
  /** Which part of the background stays in view when it is cropped. */
  bgClass?: string;
  /** Dark layer over the background that keeps the text readable. */
  shade?: string;
  art: { src: string; alt: string; width: number; height: number };
  /** Show the tracking read-outs over the background. */
  panels?: boolean;
  /** First slide: holds the page's h1 and loads its images right away. */
  first?: boolean;
};

const slides: SlideProps[] = [
  {
    first: true,
    title: "Protrack All-in-One Telematics Solutions",
    tags: [
      { label: "GPS Trackers", href: "/gps-trackers" },
      { label: "Cloud Tracking Platform", href: "/gps-supplier#tracking-platform" },
      { label: "IoT SIMs", href: "/iot-sim-card" },
      { label: "OEM & ODM", href: "/gps-supplier" },
    ],
    accent: "Powering Global Dealers, Fleet Operators, and System Integrators",
    body: "Protrack delivers industrial-grade GPS hardware, a scalable cloud platform compatible with 120+ protocols, and global multi-network IoT SIMs, providing turnkey connectivity for businesses worldwide.",
    cta: { label: "Explore Services", href: "/gps-supplier" },
    bg: "/slides/hero-bg.webp",
    art: {
      src: "/slides/hero-devices-v2.webp",
      alt: "Protrack app showing a vehicle on a live map, with a Protrack M2M SIM card and a wired GPS tracker",
      width: 934,
      height: 1400,
    },
  },
  {
    title: "Industrial-Grade GPS Trackers",
    accent: "Precision Hardware Manufactured for Fleets, Personal & Asset Tracking",
    body: "From multi-network hardwired vehicle terminals to ultra-long standby magnetic asset trackers, our rugged devices deliver pinpoint satellite accuracy and flexible OEM/ODM customization.",
    cta: { label: "Explore GPS Trackers", href: "/gps-trackers" },
    panels: true,
    bg: "/slides/trackers-bg-v2.webp",
    bgClass: "object-[22%_50%] md:object-center",
    shade:
      "bg-navy/75 md:bg-transparent md:bg-linear-to-r md:from-navy/85 md:via-navy/70 md:to-navy/35",
    art: {
      src: "/slides/trackers-devices-v2.webp",
      alt: "Four Protrack GPS trackers: two wired vehicle trackers, a magnetic asset tracker and a car charger tracker",
      width: 1006,
      height: 1457,
    },
  },
  {
    title: "Protrack365 Cloud Tracking Platform",
    accent: "One Scalable Console for Real-Time Fleet Intelligence & Personal Security",
    body: "Track millions of connected assets in real time with custom geofencing and historical route playback. Built with multi-level account hierarchies and full white-label customization across web and mobile.",
    cta: { label: "Discover Protrack365", href: "/gps-supplier#tracking-platform" },
    bg: "/slides/platform-bg-v2.webp",
    bgClass: "object-[25%_50%] md:object-center",
    shade:
      "bg-navy/75 md:bg-transparent md:bg-linear-to-r md:from-navy/80 md:via-navy/65 md:to-navy/20",
    art: {
      src: "/slides/platform-devices-v3.webp",
      alt: "Protrack365 tracking platform on a laptop, a tablet and a phone",
      width: 1120,
      height: 1300,
    },
  },
];

function Slide({
  title,
  tags,
  accent,
  body,
  cta,
  bg,
  bgClass = "",
  shade = "bg-navy/70",
  art,
  panels,
  first,
}: SlideProps) {
  const Heading = first ? "h1" : "h2";
  return (
    <>
      <Image
        src={bg}
        alt=""
        fill
        priority={first}
        sizes="100vw"
        className={`-z-20 object-cover ${bgClass}`}
      />
      <div aria-hidden className={`absolute inset-0 -z-10 ${shade}`} />
      {panels && <TrackingPanels />}

      {/* Phones: heading and tags on top, then text beside the artwork.
          Tablet and up: all text on the left, artwork on the right. */}
      <div className="mx-auto grid h-full max-w-7xl grid-cols-[1fr_auto] content-center gap-x-4 px-5 pb-8 pt-6 sm:px-8 md:gap-x-8 md:py-8 lg:min-h-[min(43vw,576px)] lg:gap-x-12 short:pb-7! short:pt-5!">
        <div className="col-span-2 min-w-0 md:col-span-1 md:self-end short:col-span-1! short:self-end!">
          <Heading className="text-[clamp(1.5rem,7.4vw,2.5rem)] font-bold leading-[1.1] tracking-tight md:text-[clamp(2rem,4.2vw,3.4rem)] short:text-[1.75rem]!">
            {title}
          </Heading>

          {tags && (
            <ul className="mt-3.5 flex flex-wrap gap-2 md:mt-5 lg:gap-3">
              {tags.map((t) => (
                <li key={t.label}>
                  <Link
                    href={t.href}
                    className="inline-flex min-h-9 items-center rounded-md bg-white/85 px-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-gold md:min-h-10 lg:min-h-11 lg:px-3 lg:text-base"
                  >
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 min-w-0 self-center md:col-start-1 md:mt-5 md:self-start short:col-start-1! short:self-start!">
          <p className="text-[17px] font-semibold leading-snug text-gold sm:text-xl lg:text-2xl">
            {accent}
          </p>
          <p className="mt-3 hidden max-w-2xl text-base leading-relaxed text-white/95 sm:block lg:text-lg short:hidden!">
            {body}
          </p>

          <Link
            href={cta.href}
            className="group mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand px-3 text-center text-sm leading-tight font-semibold text-ink transition-colors hover:bg-white sm:gap-3 sm:whitespace-nowrap sm:px-6 sm:text-base md:mt-6 md:min-h-12 short:mt-4!"
          >
            {cta.label}
            <ArrowRight
              className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 max-[400px]:hidden sm:h-5 sm:w-5"
              aria-hidden
            />
          </Link>
        </div>

        <Image
          src={art.src}
          alt={art.alt}
          width={art.width}
          height={art.height}
          priority={first}
          sizes="(min-width: 1024px) 341px, (min-width: 768px) 270px, 42vw"
          className="mt-4 h-auto w-[min(42vw,200px)] self-center drop-shadow-2xl md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 md:w-[min(28vw,270px)] lg:w-[min(25vw,341px)] short:col-start-2! short:row-span-2! short:row-start-1! short:mt-0! short:w-[170px]! xl:mr-12"
        />
      </div>
    </>
  );
}

/** Home page slider. To add a slide, add an entry to `slides`. */
export function Hero() {
  return (
    <HeroSlider labels={slides.map((s) => s.title)}>
      {slides.map((s) => (
        <Slide key={s.title} {...s} />
      ))}
    </HeroSlider>
  );
}
