import { MonitorSmartphone, Cpu, PackageSearch, Truck } from "lucide-react";

const items = [
  {
    icon: MonitorSmartphone,
    title: "Telematics Platform",
    body: "Live tracking, history playback, geofences, alerts and reports on web and mobile, in one cloud platform.",
  },
  {
    icon: Cpu,
    title: "GPS Trackers",
    body: "Reliable 4G vehicle, motorcycle and portable trackers with remote engine cut-off, built for local conditions.",
  },
  {
    icon: PackageSearch,
    title: "Asset Tracking",
    body: "Long-battery trackers for containers, generators, equipment and cargo, so you always know where your assets are.",
  },
  {
    icon: Truck,
    title: "Fleet Management",
    body: "Driver behaviour, fuel, maintenance and trip reports that cut costs and keep every vehicle accountable.",
  },
];

export function Solutions() {
  return (
    <section
      id="solutions"
      className="bg-white py-16 sm:py-20 lg:py-28"
      aria-labelledby="solutions-title"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">
            Our Solutions
          </p>
          <h2
            id="solutions-title"
            className="mt-4 text-3xl font-semibold leading-tight text-ink sm:text-4xl lg:text-5xl"
          >
            Everything you need to track what matters
          </h2>
        </div>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4 lg:gap-6">
          {items.map(({ icon: Icon, title, body }) => (
            <li
              key={title}
              className="group rounded-3xl border border-line bg-white p-6 transition-all hover:-translate-y-1 hover:border-brand-100 hover:shadow-[0_16px_40px_-16px_rgba(254,81,2,0.25)] sm:p-7"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy transition-colors group-hover:bg-brand group-hover:text-white">
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-semibold text-ink">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
