import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, Check, Mail, MessageCircle } from "lucide-react";
import { whatsapp } from "@/lib/personal";
import { contact, socials } from "@/lib/site";
import { softwarePoints, trackerProducts, useCases } from "@/lib/trackers";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const wrap = "mx-auto max-w-7xl px-4 min-[400px]:px-5 sm:px-8";
const section = "border-t border-line py-7 sm:py-9 lg:py-10";
const primaryBtn =
  "btn btn-primary";
const ghostBtn =
  "btn btn-secondary";

function Heading({
  id,
  children,
  sub,
  center = false,
}: {
  id: string;
  children: ReactNode;
  sub?: string;
  center?: boolean;
}) {
  return (
    <div
      className={`reveal ${center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}`}
    >
      <h2
        id={id}
        className="section-title"
      >
        {children}
      </h2>
      {sub && (
        <p className="desc mt-3">
          {sub}
        </p>
      )}
    </div>
  );
}

/* ---------- Intro ---------- */
export function TrackersHero() {
  return (
    <section aria-labelledby="trackers-title" className="overflow-hidden">
      <div
        className={`${wrap} grid gap-7 py-6 sm:py-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-12 lg:py-10`}
      >
        <div>
          <p
            className="anim-fade-up text-sm font-bold uppercase tracking-wider text-brand"
            style={delay(40)}
          >
            GPS Trackers
          </p>
          <h1
            id="trackers-title"
            className="anim-fade-up mt-2 text-[clamp(1.85rem,7.4vw,3.3rem)] font-bold leading-[1.07] tracking-tight text-ink"
            style={delay(100)}
          >
            Higher profits and custom solutions{" "}
            <span className="text-brand">for every business partner</span>
          </h1>
          <p
            className="lead anim-fade-up mt-4 max-w-xl"
            style={delay(180)}
          >
            We supply a wide range of GPS trackers to dealers, resellers and
            fleet companies of every size across Kenya and East Africa, at
            factory prices and with OEM options for your own brand.
          </p>
          <div
            className="anim-fade-up mt-6 grid gap-3 min-[420px]:flex min-[420px]:flex-wrap"
            style={delay(260)}
          >
            <a href="#products" className={primaryBtn}>
              View all trackers
              <ArrowRight className="h-5 w-5" aria-hidden />
            </a>
            <a
              href={whatsapp(
                "Hi Protrack GPS, I'd like prices for your GPS trackers.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={ghostBtn}
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              Ask for prices
            </a>
          </div>
        </div>

        <div className="anim-globe-in grid grid-cols-3 gap-2.5 sm:gap-4">
          {trackerProducts.map((p, i) => (
            <div
              key={p.model}
              className={`rounded-2xl border border-line bg-white p-2 sm:rounded-3xl sm:p-3 ${i === 1 ? "translate-y-4 sm:translate-y-6" : ""}`}
            >
              <Image
                src={p.image}
                alt=""
                width={300}
                height={300}
                priority
                className="h-auto w-full"
              />
              <p className="mt-1 pb-1 text-center text-[13px] font-bold text-ink sm:text-sm">
                {p.model}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Use cases ---------- */
export function TrackersUseCases() {
  return (
    <section aria-labelledby="uses-title" className={section}>
      <div className={wrap}>
        <Heading
          id="uses-title"
          center
          sub="From private cars to cargo, school buses and e-scooters, there is a Protrack tracker for every job."
        >
          Trackers for <span className="text-brand">every application</span>
        </Heading>
        <ul className="mt-6 grid gap-4 sm:mt-8 md:grid-cols-2 md:gap-5">
          {useCases.map((u, i) => (
            <li
              key={u.title}
              className="card reveal group grid overflow-hidden min-[520px]:grid-cols-[180px_1fr] lg:grid-cols-[220px_1fr]"
              style={delay(i * 80)}
            >
              <div className="relative aspect-[16/10] overflow-hidden min-[520px]:aspect-auto min-[520px]:h-full">
                <Image
                  src={u.image}
                  alt={u.alt}
                  fill
                  sizes="(max-width: 520px) 100vw, 220px"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <div className="p-5 sm:p-6">
                <h3 className="card-title sm:text-[22px]">
                  {u.title}
                </h3>
                <p className="desc mt-2">
                  {u.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Products ---------- */
export function TrackersProducts() {
  return (
    <section id="products" aria-labelledby="products-title" className={section}>
      <div className={wrap}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Heading
            id="products-title"
            sub="Our newest trackers, ready for your customers."
          >
            Latest tracker <span className="text-brand">products</span>
          </Heading>
          <a
            href={whatsapp(
              "Hi Protrack GPS, please send me your full GPS tracker catalogue.",
            )}
            target="_blank"
            rel="noopener noreferrer"
            className={`reveal ${ghostBtn} self-start sm:self-auto`}
          >
            Request full catalogue
            <ArrowRight className="h-5 w-5" aria-hidden />
          </a>
        </div>
        <ul className="mt-6 grid gap-4 sm:mt-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {trackerProducts.map((p, i) => (
            <li
              key={p.model}
              className="card reveal group flex flex-col overflow-hidden"
              style={delay(i * 100)}
            >
              <div className="flex items-center justify-center bg-surface p-4 sm:p-8">
                <Image
                  src={p.image}
                  alt={p.alt}
                  width={300}
                  height={300}
                  sizes="(max-width: 640px) 70vw, 260px"
                  className="h-auto w-full max-w-[150px] rounded-2xl mix-blend-multiply sm:max-w-[220px] transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <p className="text-sm font-bold uppercase tracking-wider text-brand">
                  {p.model}
                </p>
                <h3 className="card-title mt-0.5">
                  {p.name}
                </h3>
                <ul className="mt-3 mb-5 flex flex-wrap gap-2">
                  {p.tags.map((t) => (
                    <li
                      key={t}
                      className="rounded-full bg-brand-50 px-3 py-1 text-[13px] font-semibold text-brand ring-1 ring-brand/15"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
                <a
                  href={whatsapp(
                    `Hi Protrack GPS, I'd like the price and details for the ${p.model} ${p.name}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary mt-auto"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden />
                  Ask for price
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Software ---------- */
const appleIcon = (
  <svg
    viewBox="0 0 24 24"
    className="h-6 w-6 shrink-0"
    fill="currentColor"
    aria-hidden
  >
    <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 2 .8 3.3.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.5-1-2.5-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
  </svg>
);
const playIcon = (
  <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden>
    <path
      d="M3.6 2.3l10.5 10.5-10.5 10.5c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1z"
      fill="#2196F3"
    />
    <path
      d="M17.6 9.3l-3.5 3.5L3.6 2.3c.2-.1.6-.1.9.1l13.1 6.9z"
      fill="#4CAF50"
    />
    <path
      d="M17.6 16.3L4.5 23.2c-.3.2-.7.2-.9.1l10.5-10.5 3.5 3.5z"
      fill="#F44336"
    />
    <path
      d="M21 12.8c0 .5-.3 1-.8 1.3l-2.6 1.4-3.5-3.5 3.5-3.5 2.6 1.4c.5.3.8.8.8 1.3v1.6z"
      fill="#FFC107"
    />
  </svg>
);

function StoreBadge({
  href,
  top,
  bottom,
  icon,
}: {
  href: string;
  top: string;
  bottom: string;
  icon: ReactNode;
}) {
  return (
    <a
      href={href}
      className="flex min-h-14 items-center justify-center gap-2.5 rounded-2xl bg-ink px-4 text-white transition-colors hover:bg-black active:scale-95 sm:justify-start sm:px-5"
    >
      {icon}
      <span className="leading-tight">
        <span className="block text-[11px] text-white/80">{top}</span>
        <span className="block whitespace-nowrap text-base font-semibold">
          {bottom}
        </span>
      </span>
    </a>
  );
}

export function TrackersSoftware() {
  return (
    <section id="software" aria-labelledby="software-title" className={section}>
      <div
        className={`${wrap} grid gap-7 lg:grid-cols-2 lg:items-center lg:gap-12`}
      >
        <div className="lg:order-2">
          <Heading
            id="software-title"
            sub="Protrack365 is a reliable GPS tracking platform with over 10 years of continuous service and users around the world."
          >
            We also provide{" "}
            <span className="text-brand">one-stop software</span>
          </Heading>
          <ul className="reveal mt-5 space-y-3" style={delay(80)}>
            {softwarePoints.map((t) => (
              <li
                key={t}
                className="flex items-start gap-3 text-base text-black sm:text-[17px]"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-ink">
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <a
            href="https://www.protrack365.com"
            target="_blank"
            rel="noopener noreferrer"
            className="reveal mt-5 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-brand hover:text-brand"
            style={delay(120)}
          >
            Get a free demo account
            <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
          <div
            className="reveal mt-5 grid gap-2.5 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:gap-3"
            style={delay(160)}
          >
            <StoreBadge
              href={socials.appStore}
              top="Download on the"
              bottom="App Store"
              icon={appleIcon}
            />
            <StoreBadge
              href={socials.googlePlay}
              top="Get it on"
              bottom="Google Play"
              icon={playIcon}
            />
          </div>
        </div>
        <div className="reveal lg:order-1" style={delay(100)}>
          <Image
            src="/images/trackers-software.webp"
            alt="Protrack365 tracking platform on a desktop, laptop and phones"
            width={620}
            height={410}
            sizes="(max-width: 1024px) 100vw, 560px"
            className="mx-auto h-auto w-full max-w-[600px]"
          />
        </div>
      </div>
    </section>
  );
}

/* ---------- OEM CTA ---------- */
export function TrackersOem() {
  return (
    <section aria-labelledby="oem-title" className={section}>
      <div className={wrap}>
        <div className="reveal rounded-3xl bg-brand-50 px-5 py-8 text-center ring-1 ring-brand/15 sm:px-10 sm:py-12">
          <p className="text-sm font-bold uppercase tracking-wider text-brand">
            Global OEM services
          </p>
          <h2
            id="oem-title"
            className="section-title mx-auto mt-2 max-w-3xl"
          >
            Custom solutions that grow your{" "}
            <span className="text-brand">business and brand</span>
          </h2>
          <p className="lead mx-auto mt-3 max-w-2xl">
            We help turn your project into profitable revenue with expert
            guidance and custom solutions. Contact us to find out how we can
            take your project to the next level.
          </p>
          <div className="mx-auto mt-6 grid max-w-sm gap-3 min-[420px]:max-w-none min-[420px]:flex min-[420px]:justify-center">
            <a
              href={whatsapp(
                "Hi Protrack GPS, I'd like to discuss an OEM GPS tracker project.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={primaryBtn}
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              Talk to us on WhatsApp
            </a>
            <a
              href={`mailto:${contact.email}?subject=OEM%20GPS%20tracker%20project`}
              className={ghostBtn}
            >
              <Mail className="h-5 w-5" aria-hidden />
              Email us
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
