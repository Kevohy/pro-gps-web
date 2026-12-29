"use client";

import { useState } from "react";
import { Check, X, MessageCircle, ChevronDown } from "lucide-react";
import type { Plan } from "@/lib/personal";
import { whatsapp } from "@/lib/personal";

const VISIBLE = 5;
const toNumber = (v: string) => Number(v.replace(/,/g, ""));

export function PlanCard({ plan }: { plan: Plan }) {
  const [open, setOpen] = useState(false);
  const saving = plan.was ? toNumber(plan.was) - toNumber(plan.price) : 0;
  const extra = plan.features.length - VISIBLE + plan.notIncluded.length;
  const pop = plan.popular;

  return (
    <article
      className={`relative flex h-full flex-col rounded-3xl border bg-white p-5 min-[400px]:p-6 sm:p-7 ${
        pop
          ? "border-2 border-brand shadow-[0_24px_60px_-32px_rgba(241,141,29,0.55)]"
          : "border-line"
      }`}
    >
      {pop && (
        <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand px-4 py-1 text-xs font-bold uppercase tracking-wider text-ink">
          Most popular
        </span>
      )}

      <header>
        <p
          className={`text-sm font-semibold uppercase tracking-wider ${pop ? "text-brand" : "text-black"}`}
        >
          {plan.tagline}
        </p>
        <h3 className="mt-1 text-[1.75rem] font-bold leading-tight text-ink">
          {plan.name}
        </h3>
        <p className="mt-2 text-base leading-relaxed text-black lg:min-h-[6.5rem] xl:min-h-[4.875rem]">
          {plan.summary}
        </p>
      </header>

      <div
        className={`mt-5 rounded-2xl p-4 sm:p-5 ${pop ? "bg-brand-50" : "bg-surface"}`}
      >
        <p className="text-ink">
          <span className="mr-1 align-top text-base font-semibold text-brand">
            KSh
          </span>
          <span className="text-[2.5rem] font-bold leading-none tracking-tight">
            {plan.price}
          </span>
        </p>
        {plan.was && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <p className="text-[15px] text-black">
              <span className="sr-only">Was </span>
              <s>KSh {plan.was}</s>
            </p>
            {saving > 0 && (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-sm font-semibold text-brand ring-1 ring-brand/20">
                Save KSh {saving.toLocaleString("en-KE")}
              </span>
            )}
          </div>
        )}
        <dl className="mt-4 divide-y divide-line rounded-xl bg-white px-4 ring-1 ring-line">
          {plan.specs.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between gap-3 py-2.5 text-[15px]"
            >
              <dt className="text-black">{s.label}</dt>
              <dd
                className={`text-right font-semibold ${s.value === "None" || s.value === "Free" || s.value === "Not required" ? "text-brand" : "text-ink"}`}
              >
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-ink">
        What&apos;s included
      </p>
      <ul className="mt-3 space-y-2.5">
        {plan.features.map((f, i) => (
          <li
            key={f}
            className={`items-start gap-2.5 text-base text-black ${i >= VISIBLE && !open ? "hidden lg:flex" : "flex"}`}
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink">
              <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
            </span>
            {f}
          </li>
        ))}
        {plan.notIncluded.map((f) => (
          <li
            key={f}
            className={`items-start gap-2.5 text-base text-black/45 ${open ? "flex" : "hidden lg:flex"}`}
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface ring-1 ring-line">
              <X className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span>
              <span className="sr-only">Not included: </span>
              <s>{f}</s>
            </span>
          </li>
        ))}
      </ul>

      {extra > 0 && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold text-brand lg:hidden"
        >
          {open ? "Show less" : `Show all features (${extra} more)`}
          <ChevronDown
            className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
      )}

      <div className="mt-auto pt-6">
        <a
          href={whatsapp(
            `Hi Protrack GPS, I'd like to order the ${plan.name} plan (KSh ${plan.price}).`,
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors active:scale-95 ${
            pop
              ? "bg-brand text-ink hover:bg-ink hover:text-white"
              : "border border-ink/15 text-ink hover:border-brand hover:bg-brand hover:text-ink"
          }`}
        >
          <MessageCircle className="h-5 w-5" aria-hidden />
          Order {plan.name} plan
        </a>
      </div>
    </article>
  );
}
