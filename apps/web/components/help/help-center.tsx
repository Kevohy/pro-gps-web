"use client";

import Image from "next/image";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Search,
  X,
  ChevronDown,
  MessageCircle,
  Mail,
  Info,
} from "lucide-react";
import { categories, faqs, type CategoryId, type Faq } from "@/lib/help-faqs";
import { contact } from "@/lib/site";

// Full-colour icons (Microsoft Fluent Emoji, MIT) in /public/icons, each on a soft tint
const icons: Record<CategoryId, { src: string; tint: string }> = {
  general: { src: "/icons/satellite.svg", tint: "bg-orange-50 ring-orange-100" },
  software: { src: "/icons/mobile-phone.svg", tint: "bg-emerald-50 ring-emerald-100" },
  hardware: { src: "/icons/gear.svg", tint: "bg-amber-50 ring-amber-100" },
  billing: { src: "/icons/credit-card.svg", tint: "bg-violet-50 ring-violet-100" },
  troubleshooting: { src: "/icons/toolbox.svg", tint: "bg-rose-50 ring-rose-100" },
};

const popular: { label: string; query?: string; category?: CategoryId; faqId?: string }[] = [
  { label: "Who is my supplier?", faqId: "who-is-my-supplier" },
  { label: "Tracker offline", query: "offline" },
  { label: "App login", query: "log in" },
  { label: "Forgot password", query: "password" },
  { label: "Renew subscription", query: "renew" },
  { label: "Installation", category: "hardware" },
];

/** Turns "protrack365.com" in plain text into a link. */
function withLinks(text: string): ReactNode[] {
  return text.split(/(protrack365\.com)/g).map((part, i) =>
    part === "protrack365.com" ? (
      <a
        key={i}
        href="https://protrack365.com"
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-brand underline-offset-2 hover:underline"
      >
        protrack365.com
      </a>
    ) : (
      part
    ),
  );
}

function matches(f: Faq, q: string) {
  if (!q) return true;
  const hay = `${f.question} ${f.answer.join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

export function HelpCenter() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  const results = useMemo(
    () => faqs.filter((f) => (category === "all" || f.category === category) && matches(f, query.trim())),
    [query, category],
  );

  const counts = useMemo(() => {
    const c = {} as Record<CategoryId, number>;
    for (const cat of categories) c[cat.id] = faqs.filter((f) => f.category === cat.id).length;
    return c;
  }, []);

  const scrollToList = () =>
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const pickCategory = (id: CategoryId | "all") => {
    setCategory(id);
    setOpenId(null);
  };

  const applyPopular = (p: (typeof popular)[number]) => {
    setQuery(p.query ?? "");
    setCategory(p.category ?? "all");
    if (p.faqId) {
      // Open that exact question and bring it into view
      setOpenId(p.faqId);
      requestAnimationFrame(() =>
        document.getElementById(`item-${p.faqId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
      return;
    }
    setOpenId(null);
    scrollToList();
  };

  const catName = (id: CategoryId) => categories.find((c) => c.id === id)?.name ?? "";

  return (
    <>
      {/* Hero + search */}
      <section className="border-b border-line" aria-labelledby="help-title">
        <div className="mx-auto max-w-3xl px-4 pb-10 pt-10 text-center min-[400px]:px-5 sm:px-8 sm:pb-14 sm:pt-16">
          <h1
            id="help-title"
            className="anim-fade-up text-[clamp(2rem,9vw,3.75rem)] font-bold leading-[1.05] tracking-tight text-ink"
          >
            Protrack GPS <span className="block text-brand min-[480px]:inline">Help Center</span>
          </h1>
          <p
            className="lead anim-fade-up mx-auto mt-4 max-w-2xl"
            style={{ "--d": "120ms" } as React.CSSProperties}
          >
            Answers for tracker installation, login, troubleshooting and renewals. Search below or
            browse by category.
          </p>

          <form
            role="search"
            className="anim-fade-up relative mx-auto mt-7 max-w-2xl"
            style={{ "--d": "220ms" } as React.CSSProperties}
            onSubmit={(e) => {
              e.preventDefault();
              scrollToList();
            }}
          >
            <label htmlFor={inputId} className="sr-only">
              Search help articles
            </label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/50 sm:left-5"
              aria-hidden
            />
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpenId(null);
              }}
              placeholder="How can we help?"
              autoComplete="off"
              enterKeyHint="search"
              className={`h-14 w-full rounded-full border border-line bg-white pl-12 text-base text-ink shadow-[0_8px_30px_-12px_rgba(16,24,40,0.18)] outline-none transition placeholder:text-ink/45 focus:border-brand focus:ring-4 focus:ring-brand/15 sm:h-16 sm:pl-14 sm:text-[17px] [&::-webkit-search-cancel-button]:hidden ${query ? "pr-[144px] sm:pr-44" : "pr-[100px] sm:pr-36"}`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-[96px] top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink/60 hover:bg-surface hover:text-ink sm:right-[130px]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 h-11 -translate-y-1/2 rounded-full bg-brand px-5 text-[15px] font-semibold text-ink transition-colors hover:bg-ink hover:text-white active:scale-95 sm:h-[52px] sm:px-7 sm:text-base"
            >
              Search
            </button>
          </form>

          <div
            className="anim-fade-up mt-5"
            style={{ "--d": "320ms" } as React.CSSProperties}
          >
            <p className="text-sm text-black">Popular searches</p>
            <ul className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] min-[400px]:-mx-5 min-[400px]:px-5 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
              {popular.map((p) => (
                <li key={p.label}>
                  <button
                    type="button"
                    onClick={() => applyPopular(p)}
                    className="min-h-10 shrink-0 whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-brand hover:text-brand active:scale-95"
                  >
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Supplier notice: shown to everyone, right below the search */}
      <section aria-labelledby="supplier-notice" className="scroll-mt-4 pt-8 sm:pt-10" id="supplier">
        <div className="mx-auto max-w-4xl px-4 min-[400px]:px-5 sm:px-8">
          <div className="anim-fade-up flex gap-3 rounded-2xl border border-brand/30 bg-brand-50 p-4 min-[400px]:p-5 sm:gap-4 sm:p-6" style={{ "--d": "400ms" } as React.CSSProperties}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-ink sm:h-11 sm:w-11">
              <Info className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 id="supplier-notice" className="scroll-mt-24 text-[17px] font-bold leading-snug text-ink sm:text-lg">
                Renewals, offline trackers or account issues? Contact your supplier.
              </h2>
              <p className="desc mt-1.5">
                Your supplier is the dealer or company that sold and installed your tracker. They manage
                your account and can help you fastest with renewals, offline devices, password resets and
                any other issue.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-10 sm:py-14" aria-labelledby="cat-title">
        <div className="mx-auto max-w-7xl px-4 min-[400px]:px-5 sm:px-8">
          <h2 id="cat-title" className="section-title reveal text-center">
            Browse by <span className="text-brand">category</span>
          </h2>
          <ul className="mt-6 grid gap-3 sm:mt-9 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
            {categories.map((c, i) => {
              const icon = icons[c.id];
              const active = category === c.id;
              return (
                <li
                  key={c.id}
                  className={`reveal ${i === categories.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""}`}
                  style={{ "--d": `${i * 70}ms` } as React.CSSProperties}
                >
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      pickCategory(active ? "all" : c.id);
                      scrollToList();
                    }}
                    className={`group flex h-full w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left transition-all active:scale-[0.98] lg:flex-col lg:gap-0 lg:px-4 lg:py-6 lg:text-center ${
                      active
                        ? "border-brand shadow-[0_14px_34px_-18px_rgba(241,141,29,0.55)]"
                        : "border-line hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_34px_-20px_rgba(16,24,40,0.25)]"
                    }`}
                  >
                    <span
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ring-1 transition-transform group-hover:scale-105 lg:h-20 lg:w-20 ${icon.tint}`}
                    >
                      <Image src={icon.src} alt="" width={40} height={40} className="h-8 w-8 lg:h-11 lg:w-11" />
                    </span>
                    <span className="min-w-0 flex-1 lg:mt-4 lg:flex-none">
                      <span className="block text-[17px] font-semibold text-ink lg:text-lg">{c.name}</span>
                      <span className="mt-0.5 block text-[15px] leading-snug text-black lg:mt-1 lg:text-sm">{c.blurb}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold lg:mt-3 ${
                        active ? "bg-brand text-ink" : "bg-brand-50 text-brand"
                      }`}
                    >
                      {counts[c.id]}
                      <span className="hidden lg:inline"> articles</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* FAQ list */}
      <section className="pb-14 sm:pb-20" aria-labelledby="faq-title">
        <div ref={listRef} className="mx-auto max-w-4xl scroll-mt-4 px-4 min-[400px]:px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="faq-title" className="section-title">
                {category === "all" ? "Frequently asked questions" : catName(category)}
              </h2>
              <p className="mt-1 text-base text-black" aria-live="polite">
                {results.length} {results.length === 1 ? "article" : "articles"}
                {query.trim() ? ` for "${query.trim()}"` : ""}
              </p>
            </div>
          </div>

          {/* Category filter chips (scroll sideways on small screens) */}
          <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] min-[400px]:-mx-5 min-[400px]:px-5 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
              {[{ id: "all" as const, name: "All" }, ...categories].map((c) => {
                const active = category === c.id;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => pickCategory(c.id)}
                      className={`min-h-10 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors active:scale-95 ${
                        active ? "border-brand bg-brand text-ink" : "border-line bg-white text-ink hover:border-brand hover:text-brand"
                      }`}
                    >
                      {c.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {results.length > 0 ? (
            <ul className="mt-6 space-y-3">
              {results.map((f) => {
                const open = openId === f.id;
                const panelId = `faq-${f.id}`;
                return (
                  <li
                    key={f.id}
                    id={`item-${f.id}`}
                    className={`scroll-mt-4 overflow-hidden rounded-2xl border bg-white transition-shadow ${
                      open ? "border-brand/40 shadow-[0_14px_34px_-22px_rgba(241,141,29,0.55)]" : "border-line"
                    }`}
                  >
                    <h3>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenId(open ? null : f.id)}
                        className="flex w-full items-start gap-3 px-4 py-4 text-left min-[400px]:px-5 sm:items-center sm:gap-4 sm:px-6 sm:py-5"
                      >
                        <span className={`flex-1 text-[17px] font-semibold leading-snug sm:text-lg ${open ? "text-brand" : "text-ink"}`}>
                          {f.question}
                        </span>
                        {category === "all" && (
                          <span className="hidden shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand sm:inline">
                            {catName(f.category)}
                          </span>
                        )}
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all sm:mt-0 ${
                            open ? "rotate-180 border-brand bg-brand text-ink" : "border-line text-ink"
                          }`}
                          aria-hidden
                        >
                          <ChevronDown className="h-4 w-4" />
                        </span>
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${
                        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="desc space-y-3 border-t border-line px-4 pb-5 pt-4 min-[400px]:px-5 sm:px-6">
                          {f.answer.map((para, i) => (
                            <p key={i}>{withLinks(para)}</p>
                          ))}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-10 text-center">
              <p className="text-lg font-semibold text-ink">No articles found</p>
              <p className="mt-2 text-base text-black">
                Try different words, or ask our support team directly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  pickCategory("all");
                }}
                className="btn btn-secondary mt-5"
              >
                Show all articles
              </button>
            </div>
          )}

          {/* Still need help */}
          <div className="reveal mt-10 rounded-3xl border border-line p-6 sm:mt-14 sm:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-bold text-ink sm:text-2xl">Still need help?</h2>
                <p className="desc mt-2 max-w-md">
                  Contact your supplier first. They handle your account, renewals and device support.
                </p>
                <p className="desc mt-2 max-w-md">
                  Bought directly from Protrack? Reach our team below and send your device IMEI or
                  number plate.
                </p>
              </div>
              <div className="grid gap-3 min-[420px]:grid-cols-2 md:flex md:shrink-0">
                <a
                  href={contact.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden />
                  Chat on WhatsApp
                </a>
                <a
                  href={`mailto:${contact.email}`}
                  className="btn btn-secondary"
                >
                  <Mail className="h-5 w-5" aria-hidden />
                  Email support
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
