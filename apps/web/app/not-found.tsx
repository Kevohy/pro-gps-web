import type { Metadata } from "next";
import Link from "next/link";
import { Home, LifeBuoy } from "lucide-react";
import { PageTopBar } from "@/components/page-top-bar";
import { RedirectHome } from "@/components/redirect-home";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/** A route that lost its signal: dashed path, a broken segment and a pin with a question mark. */
function LostRoute() {
  return (
    <svg viewBox="0 0 320 200" className="h-auto w-full" aria-hidden>
      <defs>
        <pattern
          id="nf-dots"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1.2" fill="var(--color-ink)" opacity="0.1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="320" height="200" rx="28" fill="#fff4e5" />
      <rect x="0" y="0" width="320" height="200" rx="28" fill="url(#nf-dots)" />
      <path
        d="M-10 150 C40 150 60 110 110 112 S170 150 200 120"
        fill="none"
        stroke="#f18d1d"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray="2 12"
      />
      <path
        d="M232 96 C250 80 262 70 290 62"
        fill="none"
        stroke="var(--color-ink)"
        strokeOpacity="0.25"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray="2 12"
      />
      <circle
        cx="110"
        cy="112"
        r="7"
        fill="#fff"
        stroke="#f18d1d"
        strokeWidth="4"
      />
      <g transform="translate(216 108)">
        <path
          d="M-8 -8 L8 8 M8 -8 L-8 8"
          stroke="var(--color-ink)"
          strokeOpacity="0.35"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <g transform="translate(246 18)">
        <path
          d="M24 0c13.3 0 24 10.6 24 23.7C48 41 24 66 24 66S0 41 0 23.7C0 10.6 10.7 0 24 0z"
          fill="#f18d1d"
        />
        <circle cx="24" cy="23" r="13" fill="#fff" />
        <text
          x="24"
          y="29.5"
          textAnchor="middle"
          fontSize="19"
          fontWeight="800"
          fill="#f18d1d"
          fontFamily="inherit"
        >
          ?
        </text>
      </g>
      <g
        transform="translate(36 34)"
        stroke="var(--color-ink)"
        strokeOpacity="0.35"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      >
        <path d="M0 18a26 26 0 0 1 36 0" />
        <path d="M8 26a14 14 0 0 1 20 0" />
        <circle
          cx="18"
          cy="34"
          r="2.5"
          fill="var(--color-ink)"
          fillOpacity="0.35"
          stroke="none"
        />
        <path d="M-4 40 L40 -4" stroke="#f18d1d" strokeOpacity="1" />
      </g>
    </svg>
  );
}

export default function NotFound() {
  return (
    <>
      <PageTopBar />
      <main id="main" tabIndex={-1}>
        <section aria-labelledby="nf-title" className="overflow-hidden">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 min-[400px]:px-5 sm:px-8 sm:py-12 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-12 lg:py-16">
            <div className="lg:order-2">
              <div className="anim-globe-in mx-auto max-w-[420px] lg:max-w-none">
                <LostRoute />
              </div>
            </div>
            <div className="lg:order-1">
              <p className="anim-fade-up text-[clamp(4.5rem,22vw,8rem)] font-extrabold leading-none tracking-tight text-brand">
                404
              </p>
              <h1
                id="nf-title"
                className="anim-fade-up mt-2 text-[clamp(1.6rem,6.4vw,2.6rem)] font-bold leading-tight tracking-tight text-ink"
                style={{ "--d": "80ms" } as React.CSSProperties}
              >
                This page lost its signal
              </h1>
              <p
                className="lead anim-fade-up mt-3 max-w-xl"
                style={{ "--d": "140ms" } as React.CSSProperties}
              >
                The page you are looking for does not exist, has moved or is not
                ready yet. Let us take you back to the homepage.
              </p>
              <div
                className="anim-fade-up mt-6 grid gap-3 min-[420px]:flex min-[420px]:flex-wrap"
                style={{ "--d": "200ms" } as React.CSSProperties}
              >
                <Link
                  href="/"
                  className="btn btn-primary"
                >
                  <Home className="h-5 w-5" aria-hidden />
                  Back to home
                </Link>
                <Link
                  href="/help"
                  className="btn btn-secondary"
                >
                  <LifeBuoy className="h-5 w-5" aria-hidden />
                  Help Center
                </Link>
              </div>
              <RedirectHome />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
