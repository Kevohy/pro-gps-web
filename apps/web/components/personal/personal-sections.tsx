import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Check, MessageCircle, ArrowRight, Globe } from "lucide-react";
import { TrackingPanels } from "@/components/tracking-panels";
import { PlansPicker } from "@/components/personal/plans-picker";
import { ShareSection } from "@/components/share-section";
import { advantages, steps, whatsapp } from "@/lib/personal";
import { socials } from "@/lib/site";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const wrap = "mx-auto max-w-7xl px-4 min-[400px]:px-5 sm:px-8";

function IconBadge({ src, tint, size = "md" }: { src: string; tint: string; size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-14 w-14 sm:h-16 sm:w-16" : "h-12 w-12 sm:h-14 sm:w-14";
  const img = size === "lg" ? "h-8 w-8 sm:h-9 sm:w-9" : "h-7 w-7 sm:h-8 sm:w-8";
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ring-1 ${box} ${tint}`}>
      <Image src={src} alt="" width={36} height={36} className={img} />
    </span>
  );
}

function SectionTitle({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="reveal mx-auto max-w-2xl text-center">
      <h2 id={id} className="section-title">
        {children}
      </h2>
      {sub && <p className="desc mt-3">{sub}</p>}
    </div>
  );
}

/* ---------- Hero ---------- */
/** Description on the left, highway photo on the right. Phones and tablets: title, photo, then text.
 *  The empty 1fr rows keep the title and text centred beside the photo. */
export function PersonalHero() {
  return (
    <section aria-labelledby="personal-title" className="overflow-hidden">
      <div className={`${wrap} grid gap-4 py-5 text-left sm:gap-6 sm:py-7 lg:grid-cols-2 lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-12 lg:gap-y-0 lg:py-10`}>
        <h1
          id="personal-title"
          className="anim-fade-up lg:col-start-1 lg:row-start-2 text-[clamp(1.7rem,7.2vw,3.2rem)] font-bold leading-[1.08] tracking-tight text-ink lg:text-[clamp(2.2rem,3.7vw,3.2rem)]"
          style={delay(100)}
        >
          Track Your Personal Vehicle <span className="text-feature">Anytime, Anywhere</span>
        </h1>

        <div
          data-dark
          className="relative isolate aspect-[16/10] overflow-hidden rounded-2xl bg-navy md:aspect-[2/1] lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:self-center lg:aspect-[4/3]"
        >
          <Image
            src="/slides/trackers-bg-v2.webp"
            alt="Motorbike, truck and car on a Nairobi highway with live tracking details above them"
            fill
            priority
            sizes="(min-width: 1024px) 900px, (min-width: 640px) 100vw, 120vw"
            className="-z-20 object-cover object-[22%_50%]"
          />
          <TrackingPanels compact />
        </div>

        <div className="lg:col-start-1 lg:row-start-3">
          <p className="lead anim-fade-up hidden sm:block lg:mt-4" style={delay(200)}>
            Protect what matters most. Real-time GPS tracking for your car, pet or loved ones, with remote
            engine cut-off, geo-fence alerts and a free mobile app, right in the palm of your hand.
          </p>
          <p className="anim-fade-up text-base sm:mt-3 leading-relaxed text-copy" style={delay(260)}>
            The Protrack GPS app is the app of choice for car tracking among businesses and individuals, with{" "}
            <strong className="font-semibold text-ink">more than 1 million happy users</strong>. Our GPS
            trackers keep your cars, motorcycles and trucks safe and secure, and our monitoring apps give you
            full control to track your vehicles anytime, anywhere.
          </p>
          <ul className="anim-fade-up mt-4 hidden flex-wrap justify-start gap-x-4 gap-y-1.5 text-[15px] text-copy sm:flex" style={delay(320)}>
            {["Free installation", "Free mobile app", "24/7 support"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-accent" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ---------- Why choose ---------- */
export function PersonalAdvantages() {
  return (
    <section aria-labelledby="why-title" className="border-t border-line py-7 sm:py-9 lg:py-10">
      <div className={wrap}>
        <SectionTitle id="why-title" sub="Here is what sets Protrack apart for vehicle owners across Kenya and East Africa.">
          Why choose <span className="text-accent">Protrack GPS</span>
        </SectionTitle>
        <ul className="mt-6 grid gap-4 sm:mt-7 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {advantages.map((a, i) => (
            <li
              key={a.title}
              className="card reveal flex gap-4 sm:flex-col sm:gap-0"
              style={delay(i * 90)}
            >
              <IconBadge src={a.icon} tint={a.tint} />
              <div className="sm:mt-4">
                <h3 className="card-title">{a.title}</h3>
                <p className="desc mt-1.5">{a.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Plans ---------- */
export function PersonalPlans() {
  return (
    <section id="plans" aria-labelledby="plans-title" className="scroll-mt-4 border-t border-line py-7 sm:py-9 lg:py-10">
      <div className={wrap}>
        <SectionTitle id="plans-title" sub="Starting from KSh 6,999 with free installation. Pick the plan that fits your vehicle and budget.">
          Find your <span className="text-accent">perfect plan</span>
        </SectionTitle>
        <div className="reveal mt-4 flex justify-center">
          <ShareSection
            hash="plans"
            title="Protrack GPS tracker plans"
            text="Car GPS tracker plans from KSh 6,999 with free installation in Kenya."
          />
        </div>

        <PlansPicker />
        <p className="reveal mt-6 text-center text-[15px] text-copy">
          Prices in Kenyan shillings. Free installation anywhere in Kenya.
        </p>
      </div>
    </section>
  );
}

/* ---------- How it works ---------- */
export function PersonalSteps() {
  return (
    <section aria-labelledby="steps-title" className="border-t border-line py-7 sm:py-9 lg:py-10">
      <div className={wrap}>
        <SectionTitle id="steps-title" sub="Get a GPS tracker from Protrack in 3 easy steps, delivered and installed at your doorstep across Kenya.">
          It is <span className="text-accent">easier than you think</span>
        </SectionTitle>
        <div className="mt-6 grid items-center gap-6 sm:mt-8 lg:grid-cols-2 lg:gap-12">
          <div className="reveal mx-auto w-full max-w-[520px]">
            <Image
              src="/images/protrack-easy-steps.webp"
              alt="Protrack vehicle tracking: choose what suits your vehicle, pick a date, time and location for installation, then sit back and track your vehicle anytime, anywhere."
              width={1080}
              height={1080}
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 520px, 520px"
              className="h-auto w-full rounded-3xl border border-line"
            />
          </div>

          <ol className="relative mx-auto w-full max-w-[520px] lg:max-w-none">
            {steps.map((s, i) => (
              <li key={s.title} className="reveal relative flex gap-4 pb-6 last:pb-0 sm:gap-5 sm:pb-8" style={delay(i * 120)}>
                {i < steps.length - 1 && (
                  <span aria-hidden className="absolute left-6 top-14 bottom-0 w-px -translate-x-1/2 bg-line sm:left-7 sm:top-16" />
                )}
                <IconBadge src={s.icon} tint={s.tint} />
                <div className="min-w-0 pt-0.5">
                  <span className="text-sm font-bold uppercase tracking-wider text-accent">Step {i + 1}</span>
                  <h3 className="card-title mt-0.5">{s.title}</h3>
                  <p className="desc mt-1">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ---------- App ---------- */
const appleIcon = (
  <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="currentColor" aria-hidden>
    <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 2 .8 3.3.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.5-1-2.5-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
  </svg>
);
const playIcon = (
  <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden>
    <path d="M3.6 2.3l10.5 10.5-10.5 10.5c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1z" fill="#2196F3" />
    <path d="M17.6 9.3l-3.5 3.5L3.6 2.3c.2-.1.6-.1.9.1l13.1 6.9z" fill="#4CAF50" />
    <path d="M17.6 16.3L4.5 23.2c-.3.2-.7.2-.9.1l10.5-10.5 3.5 3.5z" fill="#F44336" />
    <path d="M21 12.8c0 .5-.3 1-.8 1.3l-2.6 1.4-3.5-3.5 3.5-3.5 2.6 1.4c.5.3.8.8.8 1.3v1.6z" fill="#FFC107" />
  </svg>
);

function AppBadge({ href, top, bottom, icon, dark = true, external = false }: {
  href: string; top: string; bottom: string; icon: React.ReactNode; dark?: boolean; external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl px-3 transition-all active:scale-95 sm:w-auto sm:justify-start sm:gap-3 sm:px-5 ${
        dark ? "bg-inverse text-white hover:bg-black" : "border border-line bg-panel text-ink hover:border-brand hover:text-accent"
      }`}
    >
      {icon}
      <span className="min-w-0 text-left leading-tight">
        <span className={`block text-[11px] ${dark ? "text-white/80" : "text-copy"}`}>{top}</span>
        <span className="block whitespace-nowrap text-[16px] font-semibold">{bottom}</span>
      </span>
    </a>
  );
}

const appPerks = [
  { icon: "/icons/mobile-phone.svg", tint: "bg-violet-50 ring-violet-100", text: "Phone, tablet & computer" },
  { icon: "/icons/satellite.svg", tint: "bg-sky-50 ring-sky-100", text: "Live tracking & alerts" },
  { icon: "/icons/automobile.svg", tint: "bg-rose-50 ring-rose-100", text: "Many vehicles, one app" },
  { icon: "/icons/shield.svg", tint: "bg-emerald-50 ring-emerald-100", text: "Same features everywhere" },
];

export function PersonalApp() {
  return (
    <section aria-labelledby="app-title" className="border-t border-line py-7 sm:py-9 lg:py-10">
      <div className={`${wrap} grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:gap-x-12 lg:gap-y-0`}>
        <div className="lg:col-start-2 lg:row-start-1 lg:self-end">
          <h2 id="app-title" className="section-title reveal">
            Get our platform <span className="text-feature">app now</span>
          </h2>
          <p className="desc reveal mt-3" style={delay(80)}>
            One app for everything. Use Protrack on your phone or computer and get the full experience,
            in Kenya or anywhere in the world.
          </p>
        </div>

        <div className="reveal w-full lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center" style={delay(120)}>
          <Image
            src="/images/protrack-app-promo.webp"
            alt="Protrack GPS app on Google Play: friendly user interface, white label accepted, 24/7 technical support. Click Demo for a free trial."
            width={1536}
            height={1024}
            sizes="(max-width: 1024px) 100vw, 640px"
            className="h-auto w-full rounded-2xl border border-line sm:rounded-3xl"
          />
        </div>

        <div className="lg:col-start-2 lg:row-start-2 lg:self-start">
          <ul className="reveal grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:gap-3 lg:mt-6" style={delay(160)}>
            {appPerks.map((t) => (
              <li key={t.text} className="flex items-center gap-2.5 rounded-2xl border border-line bg-panel p-3 sm:gap-3 sm:p-3.5">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 sm:h-10 sm:w-10 ${t.tint}`}>
                  <Image src={t.icon} alt="" width={22} height={22} className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
                </span>
                <span className="text-[14px] font-medium leading-snug text-ink sm:text-[15px]">{t.text}</span>
              </li>
            ))}
          </ul>

          <p className="reveal mt-6 text-sm font-bold uppercase tracking-wider text-ink" style={delay(200)}>
            Download free
          </p>
          <div className="reveal mt-3 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:gap-3" style={delay(220)}>
            <AppBadge href={socials.appStore} top="Download on the" bottom="App Store" icon={appleIcon} />
            <AppBadge href={socials.googlePlay} top="Get it on" bottom="Google Play" icon={playIcon} />
            <div className="min-[360px]:col-span-2">
              <AppBadge
                href="https://protrack365.com"
                top="Open in your browser"
                bottom="Web platform"
                icon={<Globe className="h-6 w-6 shrink-0 text-accent" aria-hidden />}
                dark={false}
                external
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Support ---------- */
function SupportCard({
  image, alt, label, title, body, cta, href, external, icon, d,
}: {
  image: string; alt: string; label: string; title: string; body: string; cta: string;
  href: string; external?: boolean; icon: React.ReactNode; d: number;
}) {
  const cls =
    "btn btn-primary";
  return (
    <article
      className="reveal group relative isolate flex min-h-[340px] overflow-hidden rounded-3xl sm:min-h-[380px] lg:min-h-[420px]"
      style={delay(d)}
    >
      <Image
        src={image}
        alt={alt}
        fill
        sizes="(max-width: 768px) 100vw, 50vw"
        className="-z-20 object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-black/45 via-black/55 to-black/70" />
      <div className="flex w-full flex-col items-center justify-center px-6 py-10 text-center sm:px-10">
        <span className="rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white ring-1 ring-white/25 backdrop-blur-sm">
          {label}
        </span>
        <h3 className="mt-3 text-[1.75rem] font-bold leading-tight text-white sm:text-3xl">{title}</h3>
        <p className="mt-3 max-w-md text-base leading-relaxed text-white sm:text-[17px]">{body}</p>
        <div className="mt-6">
          {external ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
              {icon}
              {cta}
            </a>
          ) : (
            <Link href={href} className={cls}>
              {cta}
              {icon}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function PersonalSupport() {
  return (
    <section aria-labelledby="support-title" className="border-t border-line py-7 sm:py-9 lg:py-10">
      <div className={wrap}>
        <SectionTitle id="support-title" sub="Our team is ready to help, before and after your purchase.">
          Get support from <span className="text-accent">our experts</span>
        </SectionTitle>
        <div className="mt-6 grid gap-4 sm:mt-7 md:grid-cols-2 md:gap-5">
          <SupportCard
            d={0}
            image="/images/support-presale-v2.webp"
            alt="Protrack sales team member with a headset helping a customer"
            label="Pre-sale"
            title="Before you buy"
            body="Find out how to buy a Protrack GPS tracker in your area. Our sales team will guide you through products and pricing and help you choose the right package."
            cta="Talk to sales"
            href={whatsapp("Hi Protrack GPS, I'd like help choosing a GPS tracker.")}
            external
            icon={<MessageCircle className="h-5 w-5" aria-hidden />}
          />
          <SupportCard
            d={100}
            image="/images/support-aftersale-v2.webp"
            alt="Protrack technical team monitoring live vehicle tracking maps"
            label="After-sale"
            title="After you buy"
            body="Already have a tracker? Contact your supplier with your platform account ID or device IMEI number. Our Help Center answers the most common questions."
            cta="Visit Help Center"
            href="/help"
            icon={<ArrowRight className="h-5 w-5" aria-hidden />}
          />
        </div>
      </div>
    </section>
  );
}
