import { Globe, Wrench, House, Box, ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { stats } from "@/lib/site";

type Card = {
  id?: string;
  icon: LucideIcon;
  title: string;
  body: string;
  cta: string;
  href: string;
};

const cards: Card[] = [
  {
    id: "support",
    icon: Wrench,
    title: "Technical Support",
    body: "Already using a Protrack product? Our technical team is available 24/7, worldwide, to resolve any issue and get you back on track fast.",
    cta: "Get Technical Support",
    href: "#contact",
  },
  {
    icon: House,
    title: "Personal Use",
    body: "Choose the right tracker for your vehicle or fleet and buy from our network of authorised dealers around the world.",
    cta: "Buy For Personal Use",
    href: "#solutions",
  },
  {
    icon: Box,
    title: "Business Cooperation",
    body: "Discover Protrack's latest products, or OEM/ODM your own GPS tracking hardware and platform tailored to your brand, wherever you do business.",
    cta: "Explore Business Solutions",
    href: "#contact",
  },
];

export function About() {
  return (
    <section
      id="about"
      className="bg-surface py-16 sm:py-20 lg:py-28"
      aria-labelledby="about-title"
    >
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div className="lg:border-r lg:border-line lg:pr-12">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] text-brand">
            <Globe className="h-4 w-4" aria-hidden />
            Who we are
          </p>
          <h2
            id="about-title"
            className="mt-5 text-3xl font-semibold leading-tight text-ink sm:text-4xl lg:text-5xl"
          >
            Powering Smart Tracking{" "}
            <span className="block text-brand">Around the World</span>
          </h2>
          <div className="mt-6 space-y-5 text-base leading-relaxed text-muted sm:text-lg">
            <p>
              Protrack is a global GPS tracking solutions provider, trusted
              across every continent. We combine advanced tracking hardware with
              a flexible, cloud-based platform, delivering precise, reliable
              visibility for vehicles, assets and fleets anywhere in the world.
            </p>
            <p>
              From individual vehicle owners to multinational fleets and OEM
              partners, we tailor our solutions to your needs. Wherever you
              operate, Protrack keeps you connected, backed by round-the-clock
              support.
            </p>
          </div>

          <dl className="mt-10 grid grid-cols-3 gap-3 sm:gap-4">
            {stats.map((s) => (
              <div
                key={s.label}
                className="flex flex-col-reverse rounded-2xl border border-line bg-white px-2 py-5 text-center sm:px-4 sm:py-7"
              >
                <dt className="mt-1 text-xs text-muted sm:text-sm">
                  {s.label}
                </dt>
                <dd className="text-2xl font-bold text-brand sm:text-4xl">
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <ul className="grid gap-5 sm:gap-6">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <li
                key={c.title}
                id={c.id}
                className="rounded-3xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_12px_32px_-12px_rgba(16,24,40,0.15)] sm:p-8"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:gap-6">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-brand-100 bg-brand-50 text-brand">
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-xl font-semibold text-ink sm:text-2xl">
                      {c.title}
                    </h3>
                    <p className="mt-3 leading-relaxed text-muted sm:text-[17px]">
                      {c.body}
                    </p>
                    <a
                      href={c.href}
                      className="group mt-5 inline-flex items-center gap-2 rounded-full border border-ink/15 px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:bg-brand hover:text-white"
                    >
                      {c.cta}
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </a>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
