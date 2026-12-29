import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Globe,
  Mail,
  MessageCircle,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import { contact } from "@/lib/site";
import {
  brandSteps,
  simApplications,
  simBenefits,
  simBrand,
  simFaqs,
  simQuote,
} from "@/lib/iot-sim";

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

/** Drawn SIM card, so the hero needs no photo. */
function SimCard({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`aspect-[1.58] rounded-[22px] bg-gradient-to-br from-[#ffb347] via-brand to-[#e07b00] p-[7%] text-navy shadow-[0_30px_60px_-25px_rgba(241,141,29,0.7)] [clip-path:polygon(0_0,84%_0,100%_25%,100%_100%,0_100%)] ${className}`}
      style={style}
      aria-hidden
    >
      <div className="absolute inset-0 rounded-[22px] opacity-25 [background-image:radial-gradient(rgba(255,255,255,0.7)_1px,transparent_1px)] [background-size:14px_14px]" />
      <p className="relative text-[clamp(0.85rem,3.4vw,1.25rem)] font-extrabold tracking-wide">
        PROTRACK
      </p>
      <p className="relative mt-0.5 text-[clamp(0.6rem,2.2vw,0.8rem)] font-medium text-navy">
        IoT M2M SIM
      </p>
      <div className="absolute bottom-[12%] left-[7%] grid h-[34%] w-[26%] grid-cols-3 grid-rows-3 gap-[2px] overflow-hidden rounded-lg bg-[#b8892b] p-[2px] shadow-inner">
        {Array.from({ length: 9 }).map((_, i) => (
          <span
            key={i}
            className={`rounded-[3px] ${i === 4 ? "bg-[#e9c46a]" : "bg-[#f4d67e]"}`}
          />
        ))}
      </div>
      <div className="absolute bottom-[12%] right-[7%] text-right">
        <p className="text-[clamp(0.9rem,3.6vw,1.4rem)] font-extrabold leading-none">
          2G · 3G · 4G
        </p>
        <p className="mt-1 text-[clamp(0.55rem,2vw,0.75rem)] font-medium text-navy">
          Worldwide roaming
        </p>
      </div>
    </div>
  );
}

/* ---------- Hero ---------- */
export function SimHero() {
  return (
    <section aria-labelledby="sim-title" className="overflow-hidden">
      <div
        className={`${wrap} grid gap-8 py-6 sm:py-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-12 lg:py-12`}
      >
        <div>
          <p
            className="anim-fade-up text-sm font-bold uppercase tracking-wider text-accent"
            style={delay(40)}
          >
            IoT SIM Card
          </p>
          <h1
            id="sim-title"
            className="anim-fade-up mt-2 text-[clamp(1.85rem,7.4vw,3.3rem)] font-bold leading-[1.07] tracking-tight text-ink"
            style={delay(100)}
          >
            Data SIM cards built for{" "}
            <span className="text-feature">GPS tracking</span>
          </h1>
          <p
            className="lead anim-fade-up mt-4 max-w-xl"
            style={delay(180)}
          >
            Keep every tracker online with IoT SIM cards that roam between
            networks automatically. 2G, 3G and 4G data plans sized for devices,
            with your own brand if you want it.
          </p>
          <ul
            className="anim-fade-up mt-5 grid gap-2 text-[15px] text-copy sm:grid-cols-2 sm:text-base"
            style={delay(240)}
          >
            {[
              "Automatic network roaming",
              "2G, 3G and 4G",
              "Data plans for devices",
              "Bulk orders and OEM",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-navy">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <div
            className="anim-fade-up mt-6 grid gap-3 min-[420px]:flex min-[420px]:flex-wrap"
            style={delay(300)}
          >
            <a
              href={simQuote}
              target="_blank"
              rel="noopener noreferrer"
              className={primaryBtn}
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              Get a quote
            </a>
            <a href="#faq" className={ghostBtn}>
              Read the FAQ
              <ArrowRight className="h-5 w-5" aria-hidden />
            </a>
          </div>
        </div>

        <div className="anim-globe-in relative mx-auto w-full max-w-[320px] py-6 sm:max-w-[420px]">
          <div
            aria-hidden
            className="absolute -inset-6 -z-10 rounded-full bg-[radial-gradient(circle,var(--color-brand-50),transparent_70%)]"
          />
          <div className="relative">
            <SimCard className="absolute inset-0 w-full translate-x-[8%] -translate-y-[10%] rotate-[9deg] opacity-30" />
            <SimCard className="relative w-full -rotate-[4deg]" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Why ---------- */
const benefitIcon = {
  coverage: Globe,
  cost: Wallet,
  flexible: SlidersHorizontal,
};

export function SimWhy() {
  return (
    <section id="coverage" aria-labelledby="why-sim-title" className={section}>
      <div className={wrap}>
        <Heading
          id="why-sim-title"
          center
          sub="Made for trackers that need to stay online, day and night."
        >
          Why choose our <span className="text-feature">IoT SIM card</span>
        </Heading>
        <ul className="mt-6 grid gap-4 sm:mt-8 md:grid-cols-3 md:gap-5">
          {simBenefits.map((b, i) => {
            const Icon = benefitIcon[b.key];
            return (
              <li
                key={b.key}
                className="card reveal flex gap-4 md:flex-col md:gap-0"
                style={delay(i * 100)}
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-accent ring-1 ring-brand/15 md:h-16 md:w-16">
                  <Icon
                    className="h-7 w-7 md:h-8 md:w-8"
                    strokeWidth={2}
                    aria-hidden
                  />
                </span>
                <div className="md:mt-5">
                  <h3 className="card-title">
                    {b.title}
                  </h3>
                  <p className="desc mt-1.5">
                    {b.body}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Applications ---------- */
export function SimApplications() {
  return (
    <section aria-labelledby="apps-title" className={section}>
      <div className={wrap}>
        <Heading
          id="apps-title"
          center
          sub="How businesses use IoT SIM cards in the GPS tracking industry."
        >
          Where IoT SIM cards{" "}
          <span className="text-feature">make a difference</span>
        </Heading>
        <ul className="mt-6 grid gap-4 sm:mt-8 md:grid-cols-3 md:gap-5">
          {simApplications.map((a, i) => (
            <li
              key={a.title}
              className="card reveal group flex flex-col overflow-hidden"
              style={delay(i * 100)}
            >
              <div className="relative aspect-[3/2] overflow-hidden">
                {a.image ? (
                  <Image
                    src={a.image}
                    alt={a.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 400px"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div
                    aria-hidden
                    className={`absolute inset-0 flex items-center justify-center ${a.tint}`}
                  >
                    <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(rgba(24,22,23,0.12)_1px,transparent_1px)] [background-size:16px_16px]" />
                    <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-panel shadow-[0_18px_40px_-18px_rgba(24,22,23,0.35)] ring-1 ring-line">
                      <Image
                        src={a.icon}
                        alt=""
                        width={60}
                        height={60}
                        className="h-14 w-14"
                      />
                    </span>
                  </div>
                )}
              </div>
              <div className="flex-1 p-5 sm:p-6">
                <h3 className="card-title">{a.title}</h3>
                <p className="desc mt-2">
                  {a.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Your brand ---------- */
export function SimBrand() {
  return (
    <section aria-labelledby="brand-title" className={section}>
      <div
        className={`${wrap} grid gap-6 lg:grid-cols-[0.9fr_2fr] lg:items-center lg:gap-10`}
      >
        <div className="reveal">
          <h2
            id="brand-title"
            className="section-title"
          >
            SIM cards with <span className="text-feature">your brand</span>
          </h2>
          <p className="desc mt-3">
            Make your product stand out. We brand IoT SIM cards for you in a few
            simple steps.
          </p>
          <a
            href={simBrand}
            target="_blank"
            rel="noopener noreferrer"
            className={`${primaryBtn} mt-5`}
          >
            <MessageCircle className="h-5 w-5" aria-hidden />
            Start with us
          </a>
        </div>
        <ol className="grid gap-4 md:grid-cols-3">
          {brandSteps.map((s, i) => (
            <li
              key={s.title}
              className="card reveal flex gap-4 md:flex-col md:gap-0"
              style={delay(i * 100)}
            >
              <span
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ring-1 ${s.tint}`}
              >
                <Image
                  src={s.icon}
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8"
                />
              </span>
              <div className="md:mt-4">
                <p className="text-sm font-bold uppercase tracking-wider text-accent">
                  Step {i + 1}
                </p>
                <h3 className="card-title mt-0.5">
                  {s.title}
                </h3>
                <p className="desc mt-1">
                  {s.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */
export function SimFaq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={section}>
      <div className="mx-auto max-w-4xl px-4 min-[400px]:px-5 sm:px-8">
        <Heading id="faq-title" center>
          Frequently asked <span className="text-feature">questions</span>
        </Heading>
        <div className="mt-6 space-y-3 sm:mt-8">
          {simFaqs.map((f, i) => (
            <details
              key={f.q}
              open={i === 0}
              className="reveal group rounded-2xl border border-line bg-panel open:border-brand/40 open:shadow-[0_12px_30px_-20px_rgba(24,22,23,0.35)]"
              style={delay(i * 60)}
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-ink sm:text-[17px] [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-accent transition-transform group-open:rotate-180">
                  <ChevronDown className="h-5 w-5" aria-hidden />
                </span>
              </summary>
              <p className="desc px-5 pb-5">
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- CTA ---------- */
export function SimCta() {
  return (
    <section aria-labelledby="sim-cta-title" className={section}>
      <div className={wrap}>
        <div className="reveal rounded-3xl bg-brand-50 px-5 py-8 text-center ring-1 ring-brand/15 sm:px-10 sm:py-12">
          <h2
            id="sim-cta-title"
            className="section-title"
          >
            Need IoT SIM cards for{" "}
            <span className="text-feature">your trackers?</span>
          </h2>
          <p className="lead mx-auto mt-3 max-w-xl">
            Tell us how many cards you need and where your devices work, and we
            will send you a quote.
          </p>
          <div className="mx-auto mt-6 grid max-w-sm gap-3 min-[420px]:max-w-none min-[420px]:flex min-[420px]:justify-center">
            <a
              href={simQuote}
              target="_blank"
              rel="noopener noreferrer"
              className={primaryBtn}
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              Get a quote on WhatsApp
            </a>
            <a
              href={`mailto:${contact.email}?subject=IoT%20SIM%20card%20quote`}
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
