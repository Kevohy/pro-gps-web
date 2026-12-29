"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, BadgePercent, Banknote, CalendarDays, CreditCard, Info, Loader2, Lock, MessageCircle, PackageCheck, RotateCcw, Smartphone, Store, Truck, Wrench } from "lucide-react";
import { ordersEnabled } from "@/lib/orders/flag";
import { api, requestKey } from "@/lib/orders/service";
import { cartTotals, formatKsh, getProduct, linePrice } from "@/lib/shop/catalog";
import { counties, isEmail, normaliseKenyanPhone } from "@/lib/shop/kenya";
import { whatsapp } from "@/lib/personal";
import { shop, useHydrated, useShop } from "@/lib/shop/store";
import { ChoiceCard, Field, SelectInput, TextArea, TextInput, focusFirstError } from "@/components/shop/form-fields";
import { CartSummaryLines } from "@/components/shop/cart-items";
import { ProductMedia } from "@/components/shop/shop-ui";
import { PreviewNotice } from "@/components/shop/shop-shell";
import { Turnstile, turnstileSiteKey } from "@/components/turnstile";

/*
 * Guest checkout. When ordering is switched on, the order is sent to the Protrack
 * API, which checks every field, prices the cart from the database and saves the
 * order before anything else happens. The confirmation page opens only after the
 * server has saved it. Form values are never stored in the browser.
 */

type Form = {
  name: string;
  phone: string;
  email: string;
  county: string;
  town: string;
  location: string;
  fulfilment: "delivery" | "collection";
  install: "technician" | "later" | "none";
  payment: "mpesa" | "card";
  notes: string;
};

const blank: Form = {
  name: "",
  phone: "",
  email: "",
  county: "",
  town: "",
  location: "",
  fulfilment: "delivery",
  install: "technician",
  payment: "mpesa",
  notes: "",
};

type Errors = Partial<Record<keyof Form, string>>;

function validate(f: Form): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = "Enter your full name";
  if (!f.phone.trim()) e.phone = "Enter your phone number";
  else if (!normaliseKenyanPhone(f.phone)) e.phone = "Enter a Kenyan mobile number, for example 0712 345 678";
  if (!f.email.trim()) e.email = "Enter your email address. We send your order confirmation and updates there";
  else if (!isEmail(f.email)) e.email = "Enter a valid email address, for example name@example.com";
  if (!f.county) e.county = "Choose your county";
  if (f.town.trim().length < 2) e.town = "Enter your town or area";
  if (f.fulfilment === "delivery" && f.location.trim().length < 3) e.location = "Describe where we should deliver, for example the building or landmark";
  return e;
}

const installLabels: Record<Form["install"], string> = {
  technician: "Technician installation",
  later: "Decide later",
  none: "No installation",
};

const KEY_STORE = "protrack-checkout-key";
/**
 * One request key per order attempt. Retrying the same details (double click,
 * network drop, refresh) reuses the key, so the server returns the order it
 * already saved instead of making a second one. Changing the details starts a
 * new attempt. Only a random key and a short fingerprint are kept in this tab.
 */
async function attemptKey(body: unknown) {
  const raw = new TextEncoder().encode(JSON.stringify(body));
  const sig = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", raw)).slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("");
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY_STORE) ?? "null") as { key: string; sig: string } | null;
    if (saved?.sig === sig) return saved.key;
    const key = requestKey();
    sessionStorage.setItem(KEY_STORE, JSON.stringify({ key, sig }));
    return key;
  } catch {
    return requestKey();
  }
}

export function CheckoutView() {
  const ready = useHydrated();
  const { cart } = useShop();
  const [f, setF] = useState<Form>(blank);
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [redirecting, setRedirecting] = useState(false);
  const busy = useRef(false);
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState(0);
  // After a failed submit has rendered its errors, move focus to the first one.
  useEffect(() => {
    if (attempt) focusFirstError(formRef.current);
  }, [attempt]);
  const { subtotal: localSubtotal, freeInstall, items } = cartTotals(cart);

  /*
   * The server's price for this cart. The browser's own sum is only a preview: the
   * order is priced again from the database, and if that differs from what is shown
   * here the server refuses it and sends the new total for the customer to confirm.
   */
  type Quote = { subtotal: number; discount: number; total: number; coupon: { code: string } | null; lines: { slug: string; optionId?: string; unitPrice: number }[] };
  const [quote, setQuote] = useState<Quote | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [priceNotice, setPriceNotice] = useState("");
  const [tsToken, setTsToken] = useState("");
  const [tsReset, setTsReset] = useState(0);
  const cartKey = JSON.stringify(cart.map((l) => [l.slug, l.optionId ?? "", l.qty]));
  const quoteItems = () => cart.map((l) => ({ slug: l.slug, qty: l.qty, ...(l.optionId ? { optionId: l.optionId } : {}) }));
  useEffect(() => {
    if (!ordersEnabled || !cart.length) return;
    const ctl = new AbortController();
    void api<Quote>("orders/quote", { body: { items: quoteItems(), ...(coupon ? { couponCode: coupon } : {}) }, signal: ctl.signal }).then((r) => {
      if (r.ok) setQuote(r.data);
      else if (r.error === "coupon_invalid") {
        setCoupon("");
        setCouponError(r.message);
      }
    });
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cartKey stands for the cart
  }, [cartKey, coupon]);
  const fresh = quote && quote.lines.length === cart.length ? quote : null;
  const subtotal = fresh?.subtotal ?? localSubtotal;
  const discount = fresh?.discount ?? 0;
  const shownTotal = fresh?.total ?? localSubtotal;
  const unitFor = (slug: string, optionId?: string) => fresh?.lines.find((x) => x.slug === slug && (x.optionId ?? "") === (optionId ?? ""))?.unitPrice;

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    setCouponError("");
    if (!code) return;
    setCouponBusy(true);
    const r = await api<Quote>("orders/quote", { body: { items: quoteItems(), couponCode: code } });
    setCouponBusy(false);
    if (r.ok) {
      setQuote(r.data);
      setCoupon(code);
    } else setCouponError(r.message);
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    const next = { ...f, [k]: v };
    setF(next);
    if (touched) setErrors(validate(next));
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setTouched(true);
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) {
      setAttempt((a) => a + 1);
      return;
    }
    if (!ordersEnabled) {
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    void placeOrder();
  };

  /** Sends the order. Success is shown only after the server confirms it saved the order. */
  const placeOrder = async () => {
    if (busy.current) return; // ignore repeated clicks while the first request runs
    if (turnstileSiteKey && !tsToken) {
      setSubmitError("Please wait for the security check below to finish, then try again.");
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setSubmitError("");
    const body = {
      customer: { name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim() },
      address: { county: f.county, town: f.town.trim(), location: f.fulfilment === "delivery" ? f.location.trim() : "Collection" },
      items: cart.map((l) => ({ slug: l.slug, qty: l.qty, ...(l.optionId ? { optionId: l.optionId } : {}) })),
      fulfilment: f.fulfilment,
      install: f.install,
      payment: "mpesa" as const,
      ...(f.notes.trim() ? { notes: f.notes.trim() } : {}),
      ...(coupon ? { couponCode: coupon } : {}),
    };
    // expectedTotal is the total the customer saw. It is not trusted: the server only uses it
    // to stop the order if its own total differs, so nobody pays a price they did not see.
    const res = await api<{ reference: string; replay: boolean; total?: number }>("orders", { body: { idempotencyKey: await attemptKey(body), expectedTotal: shownTotal, ...(tsToken ? { turnstileToken: tsToken } : {}), ...body } });
    if (turnstileSiteKey) setTsReset((n) => n + 1);
    busy.current = false;
    setSubmitting(false);
    if (!res.ok && res.error === "price_changed") {
      const again = await api<Quote>("orders/quote", { body: { items: quoteItems(), ...(coupon ? { couponCode: coupon } : {}) } });
      if (again.ok) setQuote(again.data);
      setPriceNotice(res.message);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setPriceNotice("");
    if (!res.ok) {
      setSubmitError(
        res.status === 0 || res.status >= 500
          ? `${res.message} If you are not sure whether the order went through, press Try again: you will not be charged or get a second order.`
          : res.message,
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    try {
      sessionStorage.removeItem(KEY_STORE);
    } catch {
      /* ignore */
    }
    setRedirecting(true);
    shop.clearCart();
    router.replace(`/order-confirmation/${encodeURIComponent(res.data.reference)}`);
  };

  if (!ready) return <div className="mx-auto h-[480px] max-w-7xl animate-pulse rounded-2xl bg-surface" aria-busy="true" aria-label="Loading checkout" />;

  if (redirecting)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center" role="status">
        <Loader2 size={28} className="animate-spin text-accent" aria-hidden />
        <p className="mt-3 font-semibold text-ink">Opening your order confirmation…</p>
      </div>
    );

  if (!cart.length && !done)
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <h2 className="text-xl font-semibold text-ink">Your cart is empty</h2>
        <p className="mt-1 text-copy">Add a product before checking out.</p>
        <Link href="/shop" className="btn btn-primary mt-6 rounded-xl">Go to the shop</Link>
      </div>
    );

  if (done) {
    const lines = cart
      .map((l) => {
        const p = getProduct(l.slug);
        if (!p) return "";
        const opt = p.options?.find((o) => o.id === l.optionId);
        return `- ${l.qty} x ${p.model ? `${p.model} ` : ""}${p.name}${opt ? ` (${opt.label})` : ""}`;
      })
      .filter(Boolean)
      .join("\n");
    // Only the order and general location go into the link: no phone number or email.
    const message = `Hi Protrack GPS, I'd like to order:\n${lines}\nSubtotal: ${formatKsh(subtotal)}\n${
      f.fulfilment === "delivery" ? "Delivery" : "Collection"
    } to ${f.town.trim()}, ${f.county}. Installation: ${installLabels[f.install]}.\nName: ${f.name.trim()}`;

    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-line bg-panel p-6 sm:p-8" role="status">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-accent">
            <Info size={24} aria-hidden />
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink">Your order details are ready</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-copy">
            Online ordering isn&apos;t live yet, so <strong className="text-ink">no order has been placed and no payment has been taken</strong>.
            To order now, send these details to our team on WhatsApp and they will confirm the price, delivery and payment with you.
          </p>
          <pre className="mt-5 whitespace-pre-wrap rounded-xl bg-surface p-4 font-sans text-sm leading-relaxed text-ink">{message}</pre>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <a href={whatsapp(message)} target="_blank" rel="noopener noreferrer" className="btn btn-primary rounded-xl">
              <MessageCircle size={18} aria-hidden /> Send on WhatsApp
            </a>
            <button type="button" onClick={() => setDone(false)} className="btn btn-secondary rounded-xl">
              <ArrowLeft size={18} aria-hidden /> Edit details
            </button>
          </div>
          <p className="mt-4 text-xs text-muted">Your details were not saved. Your cart stays on this device until you remove the items.</p>
        </div>
      </div>
    );
  }

  const err = (k: keyof Form) => errors[k];
  const errorCount = Object.keys(errors).length;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_400px] lg:gap-10">
      <div className="min-w-0 space-y-6">
        {!ordersEnabled && (
          <PreviewNotice>
            Checkout preview: no payment will be taken and no order will be placed. Your details stay on this page and are not saved.
          </PreviewNotice>
        )}

        {priceNotice && (
          <div role="alert" className="rounded-2xl border border-warn/40 bg-warn-bg p-4">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Info size={18} aria-hidden /> The price has changed
            </p>
            <p className="mt-1 text-sm text-ink">{priceNotice} Your order was not placed. The summary now shows the current prices.</p>
            <button type="submit" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-page hover:bg-accent hover:text-white">
              Confirm and place order for {formatKsh(shownTotal)}
            </button>
          </div>
        )}
        {submitError && (
          <div role="alert" className="rounded-2xl border border-danger/40 bg-danger-bg p-4 sm:p-5">
            <p className="flex items-center gap-2 font-semibold text-danger">
              <AlertTriangle size={18} aria-hidden /> Your order was not submitted
            </p>
            <p className="mt-1 text-sm text-ink">{submitError}</p>
            <button type="submit" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-page hover:bg-accent hover:text-white">
              <RotateCcw size={16} aria-hidden /> Try again
            </button>
          </div>
        )}

        {touched && errorCount > 0 && (
          <div role="alert" className="rounded-xl border border-danger/40 bg-danger-bg px-4 py-3 text-sm font-medium text-danger">
            Please fix {errorCount} {errorCount === 1 ? "field" : "fields"} below.
          </div>
        )}

        <Step n={1} title="Your details">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field id="name" label="Full name" error={err("name")}>
                <TextInput id="name" autoComplete="name" value={f.name} error={err("name")} onChange={(e) => set("name", e.target.value)} />
              </Field>
            </div>
            <Field id="phone" label="Phone number" error={err("phone")} hint="Kenyan mobile, e.g. 0712 345 678. Also used for M-PESA.">
              <TextInput
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="07XX XXX XXX"
                value={f.phone}
                error={err("phone")}
                hint="Kenyan mobile, e.g. 0712 345 678. Also used for M-PESA."
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
            <Field id="email" label="Email" error={err("email")} hint="Your confirmation and order updates go here.">
              <TextInput id="email" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={f.email} error={err("email")} hint="Your confirmation and order updates go here." onChange={(e) => set("email", e.target.value)} />
            </Field>
          </div>
        </Step>

        <Step n={2} title="Delivery">
          <fieldset>
            <legend className="sr-only">Delivery or collection</legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <ChoiceCard name="fulfilment" value="delivery" checked={f.fulfilment === "delivery"} onChange={() => set("fulfilment", "delivery")} icon={<Truck size={20} aria-hidden />} title="Delivery" text="To your home, office or any location in Kenya" />
              <ChoiceCard name="fulfilment" value="collection" checked={f.fulfilment === "collection"} onChange={() => set("fulfilment", "collection")} icon={<Store size={20} aria-hidden />} title="Collection" text="Our team confirms where and when you can collect" />
            </div>
          </fieldset>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field id="county" label="County" error={err("county")}>
              <SelectInput id="county" autoComplete="address-level1" value={f.county} error={err("county")} onChange={(e) => set("county", e.target.value)}>
                <option value="">Choose county</option>
                {counties.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </SelectInput>
            </Field>
            <Field id="town" label="Town or area" error={err("town")}>
              <TextInput id="town" autoComplete="address-level2" placeholder="e.g. Westlands" value={f.town} error={err("town")} onChange={(e) => set("town", e.target.value)} />
            </Field>
            {f.fulfilment === "delivery" && (
              <div className="sm:col-span-2">
                <Field id="location" label="Delivery location" error={err("location")}>
                  <TextInput id="location" autoComplete="street-address" placeholder="Building, street or landmark" value={f.location} error={err("location")} onChange={(e) => set("location", e.target.value)} />
                </Field>
              </div>
            )}
          </div>
        </Step>

        <Step n={3} title="Installation">
          <fieldset>
            <legend className="sr-only">Installation preference</legend>
            <div className="grid gap-2.5">
              <ChoiceCard name="install" value="technician" checked={f.install === "technician"} onChange={() => set("install", "technician")} icon={<Wrench size={20} aria-hidden />} title="Technician installation" text={freeInstall ? "Free with every package. About 30 to 45 minutes at your chosen location." : "A Protrack technician fits it at your chosen location. Our team confirms any installation cost first."} />
              <ChoiceCard name="install" value="later" checked={f.install === "later"} onChange={() => set("install", "later")} icon={<CalendarDays size={20} aria-hidden />} title="Choose a time later" text={freeInstall ? "Arrange your free installation with our team after ordering" : "Arrange installation with our team after ordering"} />
              <ChoiceCard name="install" value="none" checked={f.install === "none"} onChange={() => set("install", "none")} icon={<PackageCheck size={20} aria-hidden />} title="No installation needed" text="Delivery or collection only, for example a replacement device" />
            </div>
          </fieldset>
          <div className="mt-4">
            <Field id="notes" label="Notes" optional>
              <TextArea id="notes" placeholder="Vehicle model, best time to call, gate instructions…" value={f.notes} maxLength={500} onChange={(e) => set("notes", e.target.value)} />
            </Field>
          </div>
        </Step>

        <Step n={4} title="Payment">
          <fieldset>
            <legend className="sr-only">Payment method</legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <ChoiceCard name="payment" value="mpesa" checked={f.payment === "mpesa"} onChange={() => set("payment", "mpesa")} icon={<Smartphone size={20} aria-hidden />} title="M-PESA" tag="Coming soon" text="Pay with an M-PESA prompt on your phone" />
              <ChoiceCard name="payment" value="card" checked={false} onChange={() => undefined} disabled icon={<CreditCard size={20} aria-hidden />} title="Card" tag="Coming soon" text="Visa and Mastercard" />
            </div>
          </fieldset>
          <p className="mt-3 flex items-start gap-2 text-[13px] text-copy">
            <Banknote size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />
            Online payment is not active yet. Our team confirms the total, including any delivery charge, before you pay.
          </p>
        </Step>
      </div>

      <aside aria-labelledby="co-summary" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="co-summary" className="text-lg font-semibold text-ink">
            Order summary <span className="font-normal text-muted">({items})</span>
          </h2>
          <ul className="mt-4 space-y-3">
            {cart.map((l) => {
              const p = getProduct(l.slug);
              if (!p) return null;
              const opt = p.options?.find((o) => o.id === l.optionId);
              return (
                <li key={`${l.slug}-${l.optionId ?? ""}`} className="flex items-center gap-3">
                  <span className="relative shrink-0">
                    <ProductMedia product={p} sizes="56px" compact className="h-14 w-14 rounded-lg ring-1 ring-line" />
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-bold text-page">{l.qty}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{p.name}</span>
                    {opt && <span className="block text-xs text-copy">{opt.label}</span>}
                  </span>
                  <span className="text-sm font-semibold text-ink">{formatKsh((unitFor(l.slug, l.optionId) ?? linePrice(l)) * l.qty)}</span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 border-t border-line pt-4">
            <CartSummaryLines subtotal={subtotal} freeInstall={freeInstall} discount={discount} coupon={coupon || undefined} />
          </div>
          {ordersEnabled && (
            <div className="mt-4">
              <label htmlFor="promo" className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <BadgePercent size={15} className="text-muted" aria-hidden /> Promo code <span className="font-normal text-muted">(optional)</span>
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="promo"
                  value={couponInput}
                  maxLength={30}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={!!couponError}
                  aria-describedby={couponError ? "promo-error" : undefined}
                  onChange={(e) => setCouponInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void applyCoupon();
                    }
                  }}
                  className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-page px-3 text-sm uppercase text-ink placeholder:normal-case placeholder:text-muted focus:border-accent focus:outline-none"
                  placeholder="Enter code"
                />
                {coupon ? (
                  <button type="button" onClick={() => { setCoupon(""); setCouponInput(""); }} className="min-h-11 shrink-0 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-accent">
                    Remove
                  </button>
                ) : (
                  <button type="button" onClick={() => void applyCoupon()} disabled={couponBusy || !couponInput.trim()} className="min-h-11 shrink-0 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-accent disabled:opacity-60">
                    {couponBusy ? <Loader2 size={16} className="animate-spin" aria-label="Checking" /> : "Apply"}
                  </button>
                )}
              </div>
              {couponError && <p id="promo-error" className="mt-1.5 text-xs font-medium text-danger">{couponError}</p>}
              {coupon && !couponError && <p className="mt-1.5 text-xs font-medium text-ok">Code {coupon} applied.</p>}
            </div>
          )}
          {ordersEnabled && <Turnstile onToken={setTsToken} resetKey={tsReset} />}
          <button type="submit" disabled={submitting} aria-busy={submitting} className="btn btn-primary mt-5 w-full rounded-xl disabled:cursor-wait disabled:opacity-80">
            {submitting ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden /> Placing your order…
              </>
            ) : ordersEnabled ? (
              "Place order"
            ) : (
              "Review order"
            )}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <Lock size={13} aria-hidden /> {ordersEnabled ? "No payment is taken now. We confirm the total with you first." : "No payment is taken in this preview"}
          </p>
          <Link href="/cart" className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-accent hover:underline">
            Back to cart
          </Link>
        </div>
      </aside>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="rounded-2xl border border-line bg-panel p-4 sm:p-6">
      <h2 id={`step-${n}`} className="mb-4 flex items-center gap-3 text-lg font-semibold text-ink">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-sm font-bold text-navy">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
