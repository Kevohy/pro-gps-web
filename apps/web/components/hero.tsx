import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Cloud, Cpu, MapPin, CircuitBoard } from "lucide-react";
import { HeroSlider } from "@/components/hero-slider";
import { TrackingPanels } from "@/components/tracking-panels";

type SlideProps = {
  title: string;
  tags?: { label: string; href: string; icon: typeof MapPin }[];
  accent: string;
  body: string;
  cta: { label: string; href: string };
  bg: string;
  /** Which part of the background stays in view when it is cropped. */
  bgClass?: string;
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
      { icon: MapPin, label: "GPS Trackers", href: "/gps-trackers" },
      { icon: Cloud, label: "Cloud Tracking Platform", href: "/gps-supplier#tracking-platform" },
      { icon: CircuitBoard, label: "IoT SIMs", href: "/iot-sim-card" },
      { icon: Cpu, label: "OEM & ODM", href: "/gps-supplier" },
    ],
    accent: "Powering Global Dealers, Fleet Operators, and System Integrators",
    body: "Protrack delivers industrial-grade GPS hardware, a scalable cloud platform compatible with 120+ protocols, and global multi-network IoT SIMs, providing turnkey connectivity for businesses worldwide.",
    cta: { label: "Explore Services", href: "/personal" },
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
    art: {
      src: "/slides/platform-devices-v3.webp",
      alt: "Protrack365 tracking platform on a laptop, a tablet and a phone",
      width: 1120,
      height: 1300,
    },
  },
];

/** Decorative route behind the product artwork, kept out of the text column. */
function SignalRoute() {
  return (
    <svg className="signal-route" viewBox="0 0 600 560" fill="none" aria-hidden>
      {[160, 211, 263].map((r) => (
        <circle key={r} cx="300" cy="280" r={r} stroke="currentColor" strokeOpacity=".17" />
      ))}
      <path
        d="M72 398 C22 295 145 214 318 215 S598 210 531 116"
        stroke="var(--route)" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="4 8"
      />
      {[[72, 398], [531, 116]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="20" fill="var(--route)" opacity=".18" />
          <circle r="9" fill="var(--route)" stroke="var(--color-page)" strokeWidth="3" />
        </g>
      ))}
    </svg>
  );
}

function Slide({
  title,
  tags,
  accent,
  body,
  cta,
  bg,
  bgClass = "",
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
        className={`hero-photo -z-20 object-cover ${bgClass}`}
      />
      {panels && <TrackingPanels />}
      <div aria-hidden className="hero-wash absolute inset-0 -z-1" />

      {/* Phones: heading and tags on top, then text beside the artwork.
          Tablet and up: all text on the left, artwork on the right. */}
      <div className="mx-auto grid h-full max-w-7xl grid-cols-[1fr_auto] content-center gap-x-3 px-5 pb-11 pt-7 sm:px-8 md:grid-cols-[1.48fr_1fr] md:gap-x-5 md:pb-12 md:pt-10 lg:min-h-[min(45vw,598px)] lg:gap-x-10 short:pb-7! short:pt-5!">
        <div className="col-span-2 min-w-0 md:col-span-1 md:self-end short:col-span-1! short:self-end!">
          <Heading className="text-balance text-[clamp(1.72rem,8.1vw,2.6rem)] font-bold leading-[1.04] tracking-[-0.033em] md:text-[clamp(2.1rem,4.6vw,3.85rem)] short:text-[1.75rem]!">
            {title}
          </Heading>

          {tags && (
            <ul className="mt-4 flex flex-wrap gap-1.5 md:mt-6 lg:gap-2.5">
              {tags.map((t) => (
                <li key={t.label}>
                  <Link
                    href={t.href}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-panel/90 px-2.5 text-[13px] font-medium text-ink transition-colors hover:border-brand hover:bg-brand-50 md:min-h-10 xl:px-3 xl:text-[15px]"
                  >
                    <t.icon size={16} className="hidden text-accent min-[375px]:block" aria-hidden />
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 min-w-0 self-center md:col-start-1 md:mt-6 md:self-start short:col-start-1! short:self-start!">
          <p className="max-w-xl text-balance text-[clamp(1rem,4.5vw,1.18rem)] font-semibold leading-[1.3] text-accent sm:text-xl lg:text-[1.45rem]">
            {accent}
          </p>
          <p className="mt-3 hidden max-w-xl text-base leading-relaxed text-copy sm:block lg:text-lg short:hidden!">
            {body}
          </p>

          <Link
            href={cta.href}
            className="group mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-center text-sm leading-tight font-semibold text-navy transition-colors hover:bg-action-hover sm:gap-3 md:px-6 sm:text-base md:mt-6 md:min-h-12 short:mt-4!"
          >
            {cta.label}
            <ArrowRight
              className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 max-[400px]:hidden sm:h-5 sm:w-5"
              aria-hidden
            />
          </Link>
        </div>

        <div className="hero-art relative mt-4 w-[min(40vw,200px)] self-center justify-self-center md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 md:w-[min(28vw,300px)] lg:w-[min(24vw,321px)] short:col-start-2! short:row-span-2! short:row-start-1! short:mt-0! short:w-[170px]!">
          {first && <SignalRoute />}
          <Image
            src={art.src}
            alt={art.alt}
            width={art.width}
            height={art.height}
            priority={first}
            sizes="(min-width: 1024px) 341px, (min-width: 768px) 270px, 42vw"
            className="relative h-auto w-full drop-shadow-2xl"
          />
        </div>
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
