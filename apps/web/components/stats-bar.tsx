import type { ReactNode } from "react";
import { CountUp } from "@/components/count-up";

/* Icon artwork, drawn on a shared 500 x 500 area starting at 50,50. */

const chart = (
  <g fill="none" stroke="currentColor" strokeWidth={28} strokeLinejoin="round">
    <path d="M65 395h54v114H65zM204 257h54v252h-54zM343 368h54v141h-54zM482 257h54v252h-54z" />
    <circle cx={92} cy={258} r={27} />
    <circle cx={231} cy={119} r={27} />
    <circle cx={370} cy={230} r={27} />
    <circle cx={509} cy={119} r={27} />
    <path d="M112 238 211 139M253 136 348 213M392 213 487 136" />
  </g>
);

const globe = (
  <path
    fill="currentColor"
    fillRule="evenodd"
    d="M58 300a242 242 0 1 0 484 0a242 242 0 1 0-484 0ZM222 120L250 132 262 128 272 104H295L330 145 300 175 312 188 308 205 285 207 270 225 290 268 278 270 245 255 215 262 207 280 215 292 255 302 285 330H350Q385 340 400 373 392 400 365 428L345 490 302 497Q302 460 290 440L270 405V365Q265 345 240 333L190 308Q165 295 122 218 155 150 222 120ZM480 210Q500 265 498 328 440 315 430 268 435 235 480 210Z"
  />
);

const people = (
  <g fill="none" stroke="currentColor" strokeWidth={38}>
    <circle cx={200} cy={212} r={68} />
    <path d="M69 405C69 365 98 334 135 334C160 334 175 341 200 341S240 334 265 334C302 334 331 365 331 405V440Q331 458 313 458H87Q69 458 69 440Z" />
    <circle cx={425} cy={225} r={56} />
    <path d="M353 337C385 334 405 341 425 341S460 336 480 336C510 336 531 360 531 395V412Q531 431 512 431H373" />
  </g>
);

const device = (
  <g fill="currentColor">
    <path
      fillRule="evenodd"
      d="M200 110H395Q430 110 447 150L545 405Q560 440 540 470 528 490 505 490H95Q70 490 58 470 43 440 57 400L155 150Q170 110 200 110ZM235 150Q210 150 197 175L139 333Q136 350 152 350H448Q464 350 460 333L405 175Q395 150 372 150ZM120 398a28 28 0 0 0 0 57H480a28 28 0 0 0 0-57Z"
    />
    <path d="M232 180H368L420 318H180Z" />
    <rect x={300} y={411} width={71} height={34} rx={17} />
    <rect x={386} y={411} width={70} height={34} rx={17} />
  </g>
);

const items: { icon: ReactNode; value: string; label: string }[] = [
  { icon: chart, value: "15+", label: "Years in IoT" },
  { icon: globe, value: "150+", label: "Countries Served" },
  { icon: people, value: "99.5%", label: "Service Uptime" },
  { icon: device, value: "6M+", label: "Connected Devices" },
];

/** Row of company numbers under the home page slider. */
export function StatsBar() {
  return (
    <section aria-label="Protrack in numbers" className="border-y border-line bg-surface">
      <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-x-3 gap-y-6 md:gap-x-0 md:divide-x md:divide-line px-5 py-6 sm:px-8 sm:py-7 md:grid-cols-4 lg:py-9">
        {items.map(({ icon, value, label }) => (
          <div
            key={label}
            className="grid grid-cols-[auto_1fr] content-start items-center gap-x-2.5 md:justify-center md:grid-cols-[auto_auto] md:px-2 lg:gap-x-4"
          >
            <svg
              viewBox="50 50 500 500"
              className="row-span-2 size-8 text-brand lg:size-11"
              aria-hidden
            >
              {icon}
            </svg>
            <dt className="order-last col-start-2 text-[13px] leading-snug text-muted min-[375px]:text-sm lg:text-base">
              {label}
            </dt>
            <dd className="col-start-2 text-2xl font-bold leading-tight text-ink lg:text-[2rem]">
              <CountUp value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
