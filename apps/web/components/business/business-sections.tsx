import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, Check, Mail, MessageCircle } from "lucide-react";
import { CountUp } from "@/components/count-up";
import { whatsapp } from "@/lib/personal";
import { contact, stats } from "@/lib/site";
import {
  chat,
  customTags,
  hardwareUses,
  oneStop,
  partnerModels,
  softwareBrands,
  startSteps,
  supplierImages,
} from "@/lib/business";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const wrap = "mx-auto max-w-7xl px-4 min-[400px]:px-5 sm:px-8";
const section = "border-t border-line py-7 sm:py-9 lg:py-10";
const partnerMsg = whatsapp(
  "Hi Protrack GPS, I'd like to start a GPS tracking business. Please share partnership details.",
);

function IconBadge({
  src,
  tint,
  size = "md",
}: {
  src: string;
  tint: string;
  size?: "sm" | "md" | "lg";
}) {
  const box = {
    sm: "h-10 w-10",
    md: "h-12 w-12 sm:h-14 sm:w-14",
    lg: "h-14 w-14 sm:h-16 sm:w-16",
  }[size];
  const img = {
    sm: "h-6 w-6",
    md: "h-7 w-7 sm:h-8 sm:w-8",
    lg: "h-8 w-8 sm:h-9 sm:w-9",
  }[size];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full ring-1 ${box} ${tint}`}
    >
      <Image src={src} alt="" width={36} height={36} className={img} />
    </span>
  );
}

function SectionHead({
  id,
  children,
  sub,
  align = "center",
}: {
  id: string;
  children: ReactNode;
  sub?: string;
  align?: "center" | "left";
}) {
  const a = align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl";
  return (
    <div className={`reveal ${a}`}>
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

function Tags({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((t) => (
        <li
          key={t}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm font-medium text-ink ring-1 ring-line"
        >
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand" />
          {t}
        </li>
      ))}
    </ul>
  );
}

/** Photo area. Shows the uploaded photo, or a branded placeholder until one is added. */
function ImageSlot({
  src,
  alt,
  icon,
  tint,
  className = "",
}: {
  src: string | null;
  alt: string;
  icon: string;
  tint: string;
  className?: string;
}) {
  return (
    <div
      className={`relative aspect-[3/2] w-full overflow-hidden ${className}`}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 768px) 100vw, 420px"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <div
          aria-hidden
          className={`absolute inset-0 flex items-center justify-center ${tint}`}
        >
          <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(rgba(24,22,23,0.12)_1px,transparent_1px)] [background-size:16px_16px]" />
          <div className="absolute -right-10 -bottom-10 h-40 w-40 rounded-full bg-white/60" />
          <div className="absolute -left-8 -top-8 h-28 w-28 rounded-full bg-white/50" />
          <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-[0_18px_40px_-18px_rgba(24,22,23,0.35)] ring-1 ring-line sm:h-28 sm:w-28">
            <Image
              src={icon}
              alt=""
              width={64}
              height={64}
              className="h-14 w-14 sm:h-16 sm:w-16"
            />
          </span>
        </div>
      )}
    </div>
  );
}

const primaryBtn =
  "btn btn-primary";
const ghostBtn =
  "btn btn-secondary";

/* ---------- Hero ---------- */
export function SupplierHero() {
  return (
    <section aria-labelledby="supplier-title" className="overflow-hidden">
      <div
        className={`${wrap} grid gap-6 py-6 sm:py-8 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-12 lg:py-10`}
      >
        <div className="lg:col-start-1 lg:row-start-1">
          <p
            className="anim-fade-up text-sm font-bold uppercase tracking-wider text-brand"
            style={delay(40)}
          >
            GPS Supplier Program
          </p>
          <h1
            id="supplier-title"
            className="anim-fade-up mt-2 text-[clamp(1.85rem,7.6vw,3.4rem)] font-bold leading-[1.06] tracking-tight text-ink"
            style={delay(100)}
          >
            Start your GPS tracking business{" "}
            <span className="text-brand">with Protrack</span>
          </h1>
          <p
            className="lead anim-fade-up mt-4 max-w-xl"
            style={delay(180)}
          >
            Your GPS supplier for resellers, dealers and fleet companies across
            Kenya and East Africa. Get factory pricing, full technical support,
            marketing materials and a dedicated account manager.
          </p>
        </div>

        <div className="anim-globe-in relative lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Image
            src="/images/gps-supplier-hero.webp"
            alt="Two business partners shaking hands on a rooftop overlooking Nairobi traffic at night"
            width={935}
            height={508}
            priority
            sizes="(max-width: 1024px) 100vw, 600px"
            className="h-auto w-full rounded-2xl border border-line object-cover sm:rounded-3xl"
          />
          <div className="absolute bottom-3 left-3 right-3 grid grid-cols-3 gap-2 rounded-2xl bg-white/95 p-2.5 shadow-lg ring-1 ring-line backdrop-blur sm:bottom-4 sm:left-4 sm:right-auto sm:gap-5 sm:px-5 sm:py-3">
            {stats.map((s) => (
              <div key={s.label} className="text-center sm:text-left">
                <p className="text-lg font-bold leading-none text-brand sm:text-2xl">
                  <CountUp value={s.value} />
                </p>
                <p className="mt-1 text-[11px] font-medium leading-tight text-black sm:text-xs">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <ul
            className="anim-fade-up grid gap-2 text-[15px] text-black sm:grid-cols-2 sm:text-base"
            style={delay(240)}
          >
            {[
              "Factory direct pricing",
              "White label and OEM",
              "Free test account",
              "Local technical support",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink">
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
              href={partnerMsg}
              target="_blank"
              rel="noopener noreferrer"
              className={primaryBtn}
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              Become a partner
            </a>
            <a href="#models" className={ghostBtn}>
              See partnership options
              <ArrowRight className="h-5 w-5" aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Partnership models ---------- */
export function SupplierModels() {
  return (
    <section
      id="models"
      aria-labelledby="models-title"
      className={`${section} scroll-mt-20`}
    >
      <div className={wrap}>
        <SectionHead
          id="models-title"
          sub="Three ways to grow with Protrack. Pick the one that fits your business today and switch as you grow."
        >
          How Protrack <span className="text-brand">grows your business</span>
        </SectionHead>
        <ul className="mt-6 grid gap-4 sm:mt-8 md:grid-cols-3 md:gap-5">
          {partnerModels.map((m, i) => (
            <li
              key={m.title}
              className="card reveal group flex flex-col overflow-hidden"
              style={delay(i * 100)}
            >
              <div className="relative">
                <ImageSlot
                  src={supplierImages[m.slot]}
                  alt={m.alt}
                  icon={m.icon}
                  tint={m.tint.split(" ")[0]}
                />
                <span className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-bold text-brand shadow-sm ring-1 ring-line">
                  0{i + 1}
                </span>
                <span className="absolute right-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand shadow-sm ring-1 ring-line">
                  {m.label}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <IconBadge src={m.icon} tint={m.tint} size="sm" />
                  <h3 className="card-title">
                    {m.title}
                  </h3>
                </div>
                <p className="desc mt-3 flex-1">
                  {m.body}
                </p>
                <div className="mt-5">
                  <Tags items={m.tags} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- One-stop supply ---------- */
export function SupplierOneStop() {
  return (
    <section id="iot-sim" aria-labelledby="onestop-title" className={section}>
      <div
        className={`${wrap} grid gap-7 lg:grid-cols-2 lg:items-center lg:gap-12`}
      >
        <div>
          <SectionHead
            id="onestop-title"
            align="left"
            sub="One supplier for trackers, the tracking platform and data SIM cards, with white label, OEM and localisation in 18 languages."
          >
            One-stop GPS supply with{" "}
            <span className="text-brand">lower communication costs</span>
          </SectionHead>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {oneStop.map((o, i) => (
              <li
                key={o.title}
                className="reveal rounded-2xl border border-line bg-white p-4"
                style={delay(i * 80)}
              >
                <p className="flex items-center gap-2 text-base font-semibold text-ink">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink">
                    <Check
                      className="h-3.5 w-3.5"
                      strokeWidth={3}
                      aria-hidden
                    />
                  </span>
                  {o.title}
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-black">
                  {o.body}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="reveal grid gap-4 sm:grid-cols-[1.15fr_1fr] sm:items-center"
          style={delay(120)}
        >
          <Image
            src="/images/gps-supplier-platform.webp"
            alt="Protrack tracking platform on a monitor and phone, with two GPS trackers and an M2M 2G 3G 4G SIM card"
            width={500}
            height={400}
            sizes="(max-width: 640px) 92vw, 320px"
            className="mx-auto h-auto w-full max-w-[420px]"
          />
          <div
            className="rounded-3xl border border-line bg-surface p-3.5 sm:p-4"
            aria-label="Example conversation with Protrack"
          >
            <ul className="space-y-2.5">
              {chat.map((c, i) => (
                <li
                  key={i}
                  className={`flex items-end gap-2 ${c.from === "us" ? "flex-row-reverse" : ""}`}
                >
                  {c.from === "you" ? (
                    <Image
                      src="/icons/man-office-worker-dark.svg"
                      alt=""
                      width={28}
                      height={28}
                      className="h-7 w-7 shrink-0"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-extrabold text-ink">
                      P
                    </span>
                  )}
                  <p
                    className={`max-w-[82%] rounded-2xl px-3 py-2 text-[13px] leading-snug ${
                      c.from === "us"
                        ? "rounded-br-sm bg-brand text-ink"
                        : "rounded-bl-sm bg-white text-ink ring-1 ring-line"
                    }`}
                  >
                    <span className="sr-only">
                      {c.from === "us" ? "Protrack: " : "Partner: "}
                    </span>
                    {c.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Custom solutions ---------- */
export function SupplierCustom() {
  return (
    <section aria-labelledby="custom-title" className={section}>
      <div
        className={`${wrap} grid gap-7 lg:grid-cols-2 lg:items-center lg:gap-12`}
      >
        <div>
          <SectionHead
            id="custom-title"
            align="left"
            sub="From GPS pre-installed motorcycles to large fleet management, we use our project experience to suggest the right setup and pricing that helps you stand out from the competition."
          >
            Custom projects in{" "}
            <span className="text-brand">software and hardware</span>
          </SectionHead>
          <div className="reveal mt-5" style={delay(100)}>
            <Tags items={customTags} />
          </div>
        </div>
        <div className="reveal" style={delay(140)}>
          <Image
            src="/images/gps-supplier-custom.webp"
            alt="Custom GPS projects for cars, motorcycles, school buses, bicycles, trucks, fuel tankers, children and pets, shown on a white label tracking platform with your logo"
            width={809}
            height={410}
            sizes="(max-width: 1024px) 100vw, 600px"
            className="mx-auto h-auto w-full max-w-[640px]"
          />
        </div>
      </div>
    </section>
  );
}

/* ---------- Products & software ---------- */
export function SupplierProducts() {
  return (
    <section aria-labelledby="products-title" className={section}>
      <div className={wrap}>
        <SectionHead
          id="products-title"
          sub="GPS hardware and software built for businesses, resellers and fleet operators across Kenya and East Africa."
        >
          Our products <span className="text-brand">and services</span>
        </SectionHead>
        <div className="mt-6 grid gap-4 sm:mt-8 md:grid-cols-2 md:gap-5">
          <article
            id="gps-trackers"
            className="card reveal group flex flex-col overflow-hidden"
          >
            <ImageSlot
              src={supplierImages.hardware}
              alt="Protrack GPS tracker devices ready for installation"
              icon="/icons/gps-tracker-line.svg"
              tint="bg-orange-50"
            />
            <div className="flex flex-1 flex-col p-5 sm:p-7">
              <div className="flex items-center gap-4">
                <IconBadge
                  src="/icons/gps-tracker-line.svg"
                  tint="bg-orange-50 ring-orange-100"
                  size="lg"
                />
                <div>
                  <p className="text-sm font-bold uppercase tracking-wider text-brand">
                    Hardware
                  </p>
                  <h3 className="card-title">
                    GPS devices for every use
                  </h3>
                </div>
              </div>
              <p className="desc mt-4">
                From personal vehicles to full fleets, our GPS trackers cover
                cars, motorcycles, trucks, logistics, engineering equipment,
                school buses and more, at factory direct prices with OEM
                options.
              </p>
              <div className="mt-5">
                <Tags items={hardwareUses} />
              </div>
              <a
                href="/gps-trackers"
                className="mt-4 inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold text-brand hover:text-brand"
              >
                View all GPS trackers
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
            </div>
          </article>
          <article
            id="tracking-platform"
            className="card reveal group scroll-mt-6 flex flex-col overflow-hidden"
            style={delay(100)}
          >
            <ImageSlot
              src={supplierImages.software}
              alt="Protrack tracking platform on a laptop and phone"
              icon="/icons/tracking-platform-line.svg"
              tint="bg-sky-50"
            />
            <div className="flex flex-1 flex-col p-5 sm:p-7">
              <div className="flex items-center gap-4">
                <IconBadge
                  src="/icons/tracking-platform-line.svg"
                  tint="bg-sky-50 ring-sky-100"
                  size="lg"
                />
                <div>
                  <p className="text-sm font-bold uppercase tracking-wider text-brand">
                    Software
                  </p>
                  <h3 className="card-title">
                    A platform for any device
                  </h3>
                </div>
              </div>
              <p className="desc mt-4">
                Our tracking platform supports Coban, Teltonika, Concox,
                Queclink and over 650 other device protocols. White label ready,
                multi-language and available on phone, tablet and computer.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2 min-[420px]:grid-cols-4">
                {softwareBrands.map((b) => (
                  <span
                    key={b}
                    className="flex min-h-11 items-center justify-center rounded-xl bg-surface px-2 text-sm font-semibold text-ink ring-1 ring-line"
                  >
                    {b}
                  </span>
                ))}
              </div>
              <a
                href="https://www.protrack365.com/supportlist/devicelist.html"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold text-brand hover:text-brand"
              >
                See all 650+ supported devices
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ---------- How to start + CTA ---------- */
export function SupplierStart() {
  return (
    <section aria-labelledby="start-title" className={section}>
      <div className={wrap}>
        <SectionHead
          id="start-title"
          sub="Getting started takes three simple steps."
        >
          Start your GPS business <span className="text-brand">in 3 steps</span>
        </SectionHead>
        <ol className="mt-6 grid gap-4 sm:mt-8 md:grid-cols-3 md:gap-5">
          {startSteps.map((s, i) => (
            <li
              key={s.title}
              className="card reveal flex gap-4 md:flex-col md:gap-0"
              style={delay(i * 100)}
            >
              <IconBadge src={s.icon} tint={s.tint} />
              <div className="md:mt-4">
                <p className="text-sm font-bold uppercase tracking-wider text-brand">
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

        <div className="reveal mt-8 rounded-3xl bg-brand-50 p-6 text-center ring-1 ring-brand/15 sm:p-10">
          <h3 className="text-[clamp(1.5rem,6vw,2.25rem)] font-bold leading-tight text-ink">
            Ready to start your{" "}
            <span className="text-brand">GPS business?</span>
          </h3>
          <p className="lead mx-auto mt-3 max-w-xl">
            Talk to our partnership team today. We will answer your questions
            and set you up with samples and a free test account.
          </p>
          <div className="mx-auto mt-6 grid max-w-sm gap-3 min-[420px]:max-w-none min-[420px]:flex min-[420px]:justify-center">
            <a
              href={partnerMsg}
              target="_blank"
              rel="noopener noreferrer"
              className={primaryBtn}
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              Chat on WhatsApp
            </a>
            <a
              href={`mailto:${contact.email}?subject=GPS%20partnership`}
              className={`${ghostBtn} bg-white`}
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
