import Image from "next/image";
import Link from "next/link";
import { Phone, Mail, MapPin, ExternalLink } from "lucide-react";
import { contact, resources, socials } from "@/lib/site";
import { ordersEnabled } from "@/lib/orders/flag";

const iconCls = "h-[18px] w-[18px]";

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Personal Tracking", href: "/personal" },
  { label: "Help Center", href: "/help" },
  { label: "Shop", href: "/shop" },
  // Shown once online orders are switched on (see lib/orders/flag.ts).
  ...(ordersEnabled ? [{ label: "Track My Order", href: "/track-order" }, { label: "Track My Booking", href: "/track-booking" }] : []),
];

const socialLinks = [
  {
    label: "Facebook",
    href: socials.facebook,
    icon: (
      <svg viewBox="0 0 24 24" className={iconCls} fill="currentColor" aria-hidden>
        <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z" />
      </svg>
    ),
  },
  {
    label: "Instagram",
    href: socials.instagram,
    icon: (
      <svg viewBox="0 0 24 24" className={iconCls} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: "LinkedIn",
    href: socials.linkedin,
    icon: (
      <svg viewBox="0 0 24 24" className={iconCls} fill="currentColor" aria-hidden>
        <path d="M6.9 8.8H3.6V20h3.3V8.8zM5.2 3.5a1.9 1.9 0 100 3.8 1.9 1.9 0 000-3.8zM20.4 13.6c0-3-1.6-4.9-4.2-4.9-1.4 0-2.4.8-2.8 1.5V8.8h-3.2V20h3.3v-5.9c0-1.5.6-2.5 2-2.5 1.3 0 1.7 1 1.7 2.5V20h3.3v-6.4z" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    href: socials.youtube,
    icon: (
      <svg viewBox="0 0 24 24" className={iconCls} fill="currentColor" aria-hidden>
        <path d="M21.6 7.2a2.5 2.5 0 00-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 002.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 001.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 001.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z" />
      </svg>
    ),
  },
  {
    label: "WhatsApp",
    href: contact.whatsappHref,
    icon: (
      <svg viewBox="0 0 24 24" className={iconCls} fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
      </svg>
    ),
  },
];

function StoreBadge({
  href,
  top,
  bottom,
  icon,
}: {
  href: string;
  top: string;
  bottom: string;
  icon: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2.5 rounded-xl border border-line bg-panel px-3 py-1.5 transition-colors hover:border-brand"
    >
      <span className="text-ink">{icon}</span>
      <span className="leading-tight">
        <span className="block text-[11px] text-muted">{top}</span>
        <span className="block text-base font-semibold text-ink">{bottom}</span>
      </span>
    </a>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer
      id="contact"
      className="scroll-mt-4 border-t border-line bg-surface text-ink"
      aria-labelledby="footer-title"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-6 px-5 py-8 sm:px-8 sm:py-9 lg:grid-cols-[1.3fr_0.8fr_1fr_1.3fr] lg:gap-8 lg:py-10">
        <div className="col-span-2 lg:col-span-1">
          <Image id="footer-title" src="/logo.svg" alt="Protrack" width={162} height={24} />
          <p className="mt-3 text-base text-ink">
            Professional GPS Tracking Solution Provider
          </p>
          <p className="mt-1 text-base font-bold text-accent">
            Make GPS Business Simple
          </p>

          <ul className="mt-5 flex flex-wrap gap-2.5">
            {socialLinks.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  aria-label={s.label}
                  target={s.href.startsWith("http") ? "_blank" : undefined}
                  rel={s.href.startsWith("http") ? "noopener noreferrer" : undefined}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-line text-ink transition-colors hover:border-brand hover:bg-brand hover:text-navy"
                >
                  {s.icon}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent">
            Quick links
          </p>
          <ul className="mt-2 text-base">
            {quickLinks
              .map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="flex min-h-11 items-center text-copy hover:text-accent"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
          </ul>
        </div>

        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent">
            Resources
          </p>
          <ul className="mt-2 text-base">
            {resources.map((r) => (
              <li key={r.label}>
                <a
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 text-copy hover:text-accent"
                >
                  {r.label}
                  <ExternalLink className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-2 lg:col-span-1">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent">
            Get in touch
          </p>
          <ul className="mt-2 text-base">
            <li>
              <a href={`tel:${contact.phoneHref}`} className="flex min-h-11 items-center gap-3 text-copy hover:text-accent">
                <Phone className="h-5 w-5 shrink-0 text-accent" aria-hidden />
                {contact.phone}
              </a>
            </li>
            <li>
              <a href={`mailto:${contact.email}`} className="flex min-h-11 items-center gap-3 text-[15px] text-copy hover:text-accent">
                <Mail className="h-5 w-5 shrink-0 text-accent" aria-hidden />
                {contact.email}
              </a>
            </li>
            <li className="flex items-center gap-3 text-copy">
              <MapPin className="h-5 w-5 shrink-0 text-accent" aria-hidden />
              {contact.location}
            </li>
          </ul>

          <p className="mt-5 text-sm font-bold uppercase tracking-[0.2em] text-accent">
            Get the app
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <StoreBadge
              href={socials.appStore}
              top="Download on the"
              bottom="App Store"
              icon={
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden>
                  <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 2 .8 3.3.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.5-1-2.5-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
                </svg>
              }
            />
            <StoreBadge
              href={socials.googlePlay}
              top="Get it on"
              bottom="Google Play"
              icon={
                <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden>
                  <path d="M3.6 2.3l10.5 10.5-10.5 10.5c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1z" fill="#2196F3" />
                  <path d="M17.6 9.3l-3.5 3.5L3.6 2.3c.2-.1.6-.1.9.1l13.1 6.9z" fill="#4CAF50" />
                  <path d="M17.6 16.3L4.5 23.2c-.3.2-.7.2-.9.1l10.5-10.5 3.5 3.5z" fill="#F44336" />
                  <path d="M21 12.8c0 .5-.3 1-.8 1.3l-2.6 1.4-3.5-3.5 3.5-3.5 2.6 1.4c.5.3.8.8.8 1.3v1.6z" fill="#FFC107" />
                </svg>
              }
            />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="border-t border-line py-5 text-sm text-muted">
          <p>© {year} Protrack GPS. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
