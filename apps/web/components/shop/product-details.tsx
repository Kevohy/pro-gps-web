"use client";

import { useId, useRef, useState } from "react";
import { Check, ChevronDown, MessageSquareQuote, X as XIcon } from "lucide-react";
import { featureLabels } from "@/lib/shop/categories";
import type { Product } from "@/lib/shop/types";
import { FeatureIcon } from "@/components/shop/shop-ui";

type Section = { id: string; title: string; body: React.ReactNode };

/** Product information: tabs on large screens, accordions on phones and tablets. */
export function ProductDetails({ product: p }: { product: Product }) {
  const uid = useId();
  const allSections: Section[] = [
    {
      id: "overview",
      title: "Overview",
      body: (
        <div className="max-w-3xl space-y-3 text-[15px] leading-relaxed text-copy">
          <p>{p.description}</p>
        </div>
      ),
    },
    {
      id: "features",
      title: "Key features",
      body: (
        <div className="space-y-5">
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {p.features.map((f) => (
              <li key={f} className="flex items-center gap-3 rounded-xl bg-surface px-3.5 py-3 text-sm font-medium text-ink">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-panel text-accent ring-1 ring-line">
                  <FeatureIcon id={f} size={18} />
                </span>
                {featureLabels[f]}
              </li>
            ))}
          </ul>
          <ul className="grid gap-2 sm:grid-cols-2">
            {p.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2.5 text-[15px] text-copy">
                <Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                {h}
              </li>
            ))}
          </ul>
        </div>
      ),
    },
    {
      id: "specs",
      title: "Technical specifications",
      body: (
        <div className="max-w-3xl overflow-hidden rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Technical specifications for {p.name}</caption>
            <tbody className="divide-y divide-line">
              {p.specs.map((s) => (
                <tr key={s.label} className="odd:bg-surface/60">
                  <th scope="row" className="w-1/2 px-4 py-3 font-medium text-copy">{s.label}</th>
                  <td className="px-4 py-3 font-semibold text-ink">
                    {s.value === "Included" ? (
                      <span className="inline-flex items-center gap-1.5 text-ok"><Check size={16} aria-hidden /> Included</span>
                    ) : s.value === "Not included" ? (
                      <span className="inline-flex items-center gap-1.5 text-muted"><XIcon size={16} aria-hidden /> Not included</span>
                    ) : (
                      s.value
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {p.demo && <p className="border-t border-line bg-surface px-4 py-2.5 text-xs text-muted">Demonstration specifications, to be confirmed before launch.</p>}
        </div>
      ),
    },
    {
      id: "included",
      title: "What's included",
      body: (
        <ul className="grid max-w-3xl gap-2 sm:grid-cols-2">
          {p.included.map((i) => (
            <li key={i} className="flex items-start gap-2.5 rounded-xl border border-line px-3.5 py-3 text-[15px] text-ink">
              <Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              {i}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: "installation",
      title: "Installation",
      body: (
        <div className="max-w-3xl space-y-2 text-[15px] leading-relaxed text-copy">
          <p>{p.installation}</p>
          <p>Use <strong className="font-semibold text-ink">Book installation</strong> to choose your preferred date, time and location.</p>
        </div>
      ),
    },
    {
      id: "faq",
      title: "FAQ",
      body: p.faqs.length ? (
        <div className="max-w-3xl divide-y divide-line rounded-xl border border-line">
          {p.faqs.map((f) => (
            <details key={f.q} className="group px-4" name={`${uid}-faq`}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-4 text-[15px] leading-relaxed text-copy">{f.a}</p>
            </details>
          ))}
        </div>
      ) : (
        <p className="text-[15px] text-copy">No questions yet for this product. Ask us on WhatsApp and we&apos;ll answer quickly.</p>
      ),
    },
    {
      id: "reviews",
      title: "Reviews",
      body: (
        <div className="flex max-w-xl items-start gap-4 rounded-2xl border border-dashed border-line bg-surface p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-panel text-accent ring-1 ring-line">
            <MessageSquareQuote size={20} aria-hidden />
          </span>
          <div>
            <p className="font-semibold text-ink">No reviews yet</p>
            <p className="mt-1 text-sm leading-relaxed text-copy">
              Verified customer reviews will appear here once online ordering is live.
            </p>
          </div>
        </div>
      ),
    },
  ];
  // Leave out sections with nothing published yet (products sold on quote).
  const sections = allSections.filter((sec) => !(sec.id === "specs" && p.specs.length === 0) && !(sec.id === "included" && p.included.length === 0));

  const [active, setActive] = useState(sections[0].id);
  const [open, setOpen] = useState<Record<string, boolean>>({ overview: true });
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const n = sections.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(sections[next].id);
    tabs.current[next]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Product information" className="hidden gap-1 border-b border-line lg:flex">
        {sections.map((s, i) => (
          <button
            key={s.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            id={`${uid}-tab-${s.id}`}
            role="tab"
            type="button"
            aria-selected={active === s.id}
            aria-controls={`${uid}-panel-${s.id}`}
            tabIndex={active === s.id ? 0 : -1}
            onClick={() => setActive(s.id)}
            onKeyDown={(e) => onTabKey(e, i)}
            className={`-mb-px min-h-12 whitespace-nowrap border-b-2 px-4 text-[15px] font-semibold transition-colors ${
              active === s.id ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="divide-y divide-line rounded-2xl border border-line lg:divide-y-0 lg:rounded-none lg:border-0">
        {sections.map((s) => {
          const isOpen = !!open[s.id];
          return (
            <section key={s.id} aria-labelledby={`${uid}-h-${s.id}`}>
              <h2 id={`${uid}-h-${s.id}`} className="lg:sr-only">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${uid}-panel-${s.id}`}
                  onClick={() => setOpen((o) => ({ ...o, [s.id]: !o[s.id] }))}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left text-base font-semibold text-ink lg:hidden"
                >
                  {s.title}
                  <ChevronDown size={20} className={`shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
                <span className="hidden lg:inline">{s.title}</span>
              </h2>
              <div
                id={`${uid}-panel-${s.id}`}
                role="region"
                aria-labelledby={`${uid}-h-${s.id}`}
                className={`px-4 pb-5 lg:px-0 lg:pb-0 lg:pt-7 ${isOpen ? "block" : "hidden"} ${active === s.id ? "lg:block" : "lg:hidden"}`}
              >
                {s.body}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
