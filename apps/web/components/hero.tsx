import Image from "next/image";
import { solutions } from "@/lib/site";

export function Hero() {
  return (
    <section
      id="top"
      className="relative isolate overflow-hidden bg-white"
      aria-labelledby="hero-title"
    >
      {/* soft background wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(60%_50%_at_50%_100%,var(--color-brand-50),transparent_70%),radial-gradient(40%_40%_at_85%_10%,var(--color-navy-50),transparent_70%)]"
      />

      {/* globe + orange ring */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[40%] -z-10 aspect-square w-[150vw] max-w-[860px] -translate-x-1/2 sm:top-[36%] sm:w-[110vw] lg:top-[33%]"
      >
        <svg
          viewBox="0 0 600 600"
          className="absolute -inset-[6%] h-[112%] w-[112%] animate-spin-slow"
        >
          <defs>
            <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FE5102" stopOpacity="0" />
              <stop offset="0.5" stopColor="#FE5102" stopOpacity="0.85" />
              <stop offset="1" stopColor="#FE5102" />
            </linearGradient>
          </defs>
          <circle
            cx="300"
            cy="300"
            r="290"
            fill="none"
            stroke="#FE5102"
            strokeOpacity="0.18"
            strokeWidth="1"
          />
          <path
            d="M300 10 A290 290 0 0 1 590 300 A290 290 0 0 1 430 560"
            fill="none"
            stroke="url(#ringGrad)"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <circle cx="152" cy="52" r="7" fill="#f5c79a" className="animate-float-dot" />
          <circle cx="520" cy="150" r="5" fill="#FE5102" fillOpacity="0.6" />
          <circle cx="470" cy="455" r="10" fill="#ffb27a" className="animate-float-dot" />
        </svg>
        <Image
          src="/globe.svg"
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 150vw, 860px"
          className="object-contain"
        />
      </div>

      <div className="mx-auto flex min-h-[560px] max-w-7xl flex-col items-center px-5 pb-24 pt-14 text-center sm:min-h-[640px] sm:px-8 sm:pt-20 lg:min-h-[720px] lg:pt-20">
        <h1
          id="hero-title"
          className="text-[2.6rem] font-bold uppercase leading-[0.95] tracking-tight text-ink sm:text-6xl md:text-7xl lg:whitespace-nowrap lg:text-[5.5rem] xl:text-[6.25rem]"
        >
          Welcome to <span className="block text-brand md:inline">Protrack</span>
        </h1>

        <p className="mt-6 max-w-2xl text-lg font-semibold text-ink backdrop-blur-sm sm:text-2xl lg:text-[2rem] lg:leading-snug">
          The Global Leader in Professional GPS Tracking Solutions
        </p>

        <ul className="mt-8 grid w-full max-w-sm grid-cols-2 gap-3 sm:flex sm:max-w-none sm:flex-wrap sm:justify-center sm:gap-4">
          {solutions.map((s) => (
            <li key={s.label}>
              <a
                href={s.href}
                className="flex h-full items-center justify-center rounded-full border border-ink/15 bg-white/85 px-4 py-2.5 text-sm font-medium text-ink shadow-sm backdrop-blur transition-colors hover:border-brand hover:text-brand sm:px-7 sm:py-3 sm:text-base"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
