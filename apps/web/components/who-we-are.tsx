import { BellRing, FileText, MapPin, Truck } from "lucide-react";
import { PromoVideo } from "@/components/promo-video";

/** Each point is a scene in the video, in the order it appears. */
const points = [
  {
    icon: MapPin,
    title: "Live vehicle status",
    text: "See where each vehicle is and what it is doing.",
  },
  {
    icon: BellRing,
    title: "Alerts when things change",
    text: "Get notified on your phone or by email.",
  },
  {
    icon: FileText,
    title: "History and reports",
    text: "Review daily trips and schedule reports to your email.",
  },
  {
    icon: Truck,
    title: "All your fleets in one system",
    text: "Manage them from one account.",
  },
];

/**
 * Company introduction with the promo video, under the stats row.
 * Phone: everything stacked. Tablet: heading and text share a row above a
 * full-width video. Desktop: text beside the video, level at top and bottom.
 */
export function WhoWeAre() {
  return (
    <section
      id="about"
      aria-labelledby="who-title"
      className="scroll-mt-4 bg-page pt-8 sm:pt-10 lg:pt-14"
    >
      <div className="mx-auto grid max-w-7xl gap-5 px-5 pb-6 sm:gap-6 sm:px-8 sm:pb-7 lg:pb-9 xl:grid-cols-[1fr_1.15fr] xl:gap-x-12">
        <div className="grid gap-4 md:grid-cols-2 md:gap-x-10 xl:flex xl:flex-col xl:justify-between xl:gap-4">
          <div>
            <p className="font-semibold text-accent">Who We Are</p>
            <h2
              id="who-title"
              className="mt-1 text-balance text-[1.7rem] font-semibold leading-tight text-ink sm:text-4xl xl:text-[3.25rem] xl:leading-[1.2]"
            >
              Efficient, Secure GPS Tracking for Every Vehicle You Run
            </h2>
          </div>
          <p className="text-base leading-relaxed text-muted sm:text-[17px] md:self-end md:text-lg xl:self-auto xl:text-[19px] xl:leading-[1.8]">
            Protrack is a global manufacturer and exporter of GPS trackers. We
            bring the devices, SIM connectivity and online tracking platform
            together, so you can follow your vehicles at any time.
          </p>
        </div>
        <PromoVideo
          src="/about/protrack-intro-54s.mp4"
          poster="/about/protrack-intro-poster.webp"
          label="Protrack introduction video: live vehicle status, alerts, history reports and fleet management"
        />
        <ul className="grid gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4 xl:col-span-2">
          {points.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="rounded-2xl border border-line bg-surface p-4 max-[359px]:flex max-[359px]:gap-3 transition-colors hover:border-brand sm:p-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-accent">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-[360px]:mt-3">
                <h3 className="font-semibold leading-snug text-ink">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
