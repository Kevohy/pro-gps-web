"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bike, Bus, Car, Check, CheckCircle2, Info, Loader2, Mail, MessageCircle, Package, PackageSearch, Pencil, Truck } from "lucide-react";
import { ordersEnabled } from "@/lib/orders/flag";
import { api, requestKey } from "@/lib/orders/service";
import { allProducts, getProduct } from "@/lib/shop/catalog";
import { counties, isEmail, normaliseKenyanPhone } from "@/lib/shop/kenya";
import { whatsapp } from "@/lib/personal";
import { ChoiceCard, Field, SelectInput, TextArea, TextInput, focusFirstError } from "@/components/shop/form-fields";
import { PreviewNotice } from "@/components/shop/shop-shell";
import { Turnstile, turnstileSiteKey } from "@/components/turnstile";
import { CategoryIcon, productTitle } from "@/components/shop/shop-ui";

/*
 * Installation booking in six steps. Answers live in memory only, so going back
 * keeps them. When booking is switched on, the request is sent to the Protrack
 * API, which checks it and saves it as a request (not a confirmed appointment)
 * before the reference is shown.
 */

const OWN = "own-device";
const installable = allProducts().filter((p) => ["vehicle", "motorcycle", "fleet", "dashcam", "accessories", "alarm"].includes(p.category));

type Data = {
  product: string;
  vehicleType: string;
  make: string;
  model: string;
  year: string;
  reg: string;
  county: string;
  town: string;
  place: string;
  address: string;
  date: string;
  slot: string;
  name: string;
  phone: string;
  email: string;
  orderRef: string;
  notes: string;
};

const blank: Data = {
  product: "",
  vehicleType: "",
  make: "",
  model: "",
  year: "",
  reg: "",
  county: "",
  town: "",
  place: "home",
  address: "",
  date: "",
  slot: "",
  name: "",
  phone: "",
  email: "",
  orderRef: "",
  notes: "",
};

type Errors = Partial<Record<keyof Data, string>>;

const steps = ["Product", "Vehicle", "Location", "Date and time", "Contact", "Review"] as const;

const vehicleTypes = [
  { id: "car", label: "Car or SUV", icon: <Car size={20} aria-hidden /> },
  { id: "motorcycle", label: "Motorcycle", icon: <Bike size={20} aria-hidden /> },
  { id: "van", label: "Van, matatu or bus", icon: <Bus size={20} aria-hidden /> },
  { id: "truck", label: "Truck or lorry", icon: <Truck size={20} aria-hidden /> },
];

const slots = [
  { id: "morning", label: "Morning", text: "8:00 am – 11:00 am" },
  { id: "midday", label: "Midday", text: "11:00 am – 2:00 pm" },
  { id: "afternoon", label: "Afternoon", text: "2:00 pm – 5:00 pm" },
];

const places: Record<string, string> = { home: "Home", work: "Office or workplace", other: "Another location" };

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function validateStep(step: number, d: Data): Errors {
  const e: Errors = {};
  if (step === 0 && !d.product) e.product = "Choose what you would like installed";
  if (step === 1) {
    if (!d.vehicleType) e.vehicleType = "Choose your vehicle type";
    if (d.make.trim().length < 2) e.make = "Enter the vehicle make, for example Toyota";
    if (!d.model.trim()) e.model = "Enter the vehicle model, for example Fielder";
    if (d.reg.trim() && !/^[A-Za-z0-9 ]{2,12}$/.test(d.reg.trim())) e.reg = "Use letters and numbers only, for example KDA 123A";
    if (d.year && !/^(19[5-9]\d|20[0-4]\d)$/.test(d.year.trim())) e.year = "Enter a 4-digit year, or leave it blank";
  }
  if (step === 2) {
    if (!d.county) e.county = "Choose your county";
    if (d.town.trim().length < 2) e.town = "Enter your town or area";
    if (d.address.trim().length < 3) e.address = "Describe the location, for example the building or landmark";
  }
  if (step === 3) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (!d.date) e.date = "Choose a preferred date";
    else if (d.date < isoDay(tomorrow)) e.date = "Choose a date from tomorrow onwards";
    if (!d.slot) e.slot = "Choose a preferred time";
  }
  if (step === 4) {
    if (d.name.trim().length < 2) e.name = "Enter your full name";
    if (!d.phone.trim()) e.phone = "Enter your phone number";
    else if (!normaliseKenyanPhone(d.phone)) e.phone = "Enter a Kenyan mobile number, for example 0712 345 678";
    if (!d.email.trim()) e.email = "Enter your email address. We send your booking details and updates there";
    else if (!isEmail(d.email)) e.email = "Enter a valid email address, for example name@example.com";
    if (d.orderRef.trim() && !/^PT-ORD-\d{4}-\d{6}$/i.test(d.orderRef.trim())) e.orderRef = "Order references look like PT-ORD-2026-000001, or leave it blank";
  }
  return e;
}

const productLabel = (slug: string) => (slug === OWN ? "A tracker I already have" : (() => { const p = getProduct(slug); return p ? productTitle(p) : ""; })());

export function BookingView() {
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [d, setD] = useState<Data>(blank);
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const [booked, setBooked] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [tsToken, setTsToken] = useState("");
  const [tsReset, setTsReset] = useState(0);
  const [submitError, setSubmitError] = useState("");
  const bookingKey = useRef<{ key: string; sig: string } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (attempt) focusFirstError(panel.current);
  }, [attempt]);

  // Preselect the product when arriving from a product page (?product=slug).
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("product");
    if (slug && (slug === OWN || installable.some((p) => p.slug === slug))) queueMicrotask(() => setD((s) => ({ ...s, product: slug })));
  }, []);

  // Move focus to the new step's heading for keyboard and screen reader users.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
    panel.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  const set = <K extends keyof Data>(k: K, v: Data[K]) => {
    const next = { ...d, [k]: v };
    setD(next);
    if (errors[k]) setErrors(validateStep(step, next));
  };

  const next = () => {
    const e = validateStep(step, d);
    setErrors(e);
    if (Object.keys(e).length) {
      setAttempt((a) => a + 1);
      return;
    }
    const n = Math.min(steps.length - 1, step + 1);
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
  };
  const back = () => {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
  };
  const goTo = (i: number) => {
    if (i <= maxStep) {
      setErrors({});
      setStep(i);
    }
  };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  const vehicle = vehicleTypes.find((v) => v.id === d.vehicleType)?.label ?? "";
  const slot = slots.find((s) => s.id === d.slot);
  const dateText = d.date ? new Date(`${d.date}T12:00:00`).toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";

  const summary = [
    { step: 0, label: "Product", value: productLabel(d.product) },
    { step: 1, label: "Vehicle", value: [vehicle, [d.make, d.model].filter(Boolean).join(" "), d.year].filter(Boolean).join(", ") + (d.reg ? ` (${d.reg.toUpperCase()})` : "") },
    { step: 2, label: "Location", value: [d.address, d.town, d.county].filter(Boolean).join(", ") + (d.place ? ` · ${places[d.place]}` : "") },
    { step: 3, label: "Preferred time", value: [dateText, slot ? `${slot.label}, ${slot.text}` : ""].filter(Boolean).join(" · ") },
    { step: 4, label: "Contact", value: [d.name, d.phone, d.email].filter(Boolean).join(" · ") + (d.orderRef.trim() ? ` · Order ${d.orderRef.trim().toUpperCase()}` : "") },
  ];

  /**
   * Sends the request. The same details reuse the same request key, so a double
   * click or a retry after a network drop never creates a second booking.
   */
  const sendRequest = async () => {
    if (submitting) return;
    if (turnstileSiteKey && !tsToken) {
      setSubmitError("Please wait for the security check below to finish, then try again.");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    const body = {
      customer: { name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim() },
      service: d.product,
      vehicle: { type: vehicle, make: d.make.trim(), model: d.model.trim(), ...(d.year.trim() ? { year: d.year.trim() } : {}), ...(d.reg.trim() ? { reg: d.reg.trim().toUpperCase() } : {}) },
      address: { county: d.county, town: d.town.trim(), location: d.address.trim(), place: d.place },
      preferred: { date: d.date, slot: d.slot },
      ...(d.orderRef.trim() ? { orderReference: d.orderRef.trim().toUpperCase() } : {}),
      ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
    };
    const sig = JSON.stringify(body);
    if (bookingKey.current?.sig !== sig) bookingKey.current = { key: requestKey(), sig };
    const res = await api<{ reference: string }>("bookings", { body: { idempotencyKey: bookingKey.current.key, ...(tsToken ? { turnstileToken: tsToken } : {}), ...body } });
    if (turnstileSiteKey) setTsReset((n) => n + 1);
    setSubmitting(false);
    if (!res.ok) {
      setSubmitError(
        res.status === 0 || res.status >= 500
          ? `${res.message} If you are not sure whether it went through, press Send request again: it will not create a second booking.`
          : res.message,
      );
      return;
    }
    setBooked(res.data.reference);
    setSent(true);
  };

  // The WhatsApp message carries the request but not the phone number or email.
  const message = `Hi Protrack GPS, I'd like to book an installation.\nProduct: ${summary[0].value}\nVehicle: ${summary[1].value}\nLocation: ${d.town}, ${d.county} (${places[d.place]})\nPreferred: ${summary[3].value}\nName: ${d.name.trim()}${d.notes.trim() ? `\nNotes: ${d.notes.trim()}` : ""}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-10">
      <div ref={panel} className="min-w-0 scroll-mt-24">
        {/* Progress */}
        <nav aria-label="Booking steps">
          <p className="text-sm font-medium text-copy lg:hidden">
            Step {step + 1} of {steps.length}: <span className="font-semibold text-ink">{steps[step]}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface lg:hidden" aria-hidden>
            <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
          <ol className="hidden items-center gap-1 lg:flex">
            {steps.map((s, i) => {
              const state = i === step ? "current" : i <= maxStep ? "done" : "todo";
              return (
                <li key={s} className="flex flex-1 items-center gap-1 last:flex-none">
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    disabled={i > maxStep}
                    aria-current={i === step ? "step" : undefined}
                    className="group inline-flex min-h-11 items-center gap-2 rounded-lg pr-1 text-left text-sm font-semibold disabled:cursor-default"
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-bold transition-colors ${
                        state === "current" ? "bg-brand text-navy" : state === "done" ? "bg-ink text-page group-hover:bg-accent" : "bg-surface text-muted ring-1 ring-line"
                      }`}
                    >
                      {state === "done" && i < step ? <Check size={15} strokeWidth={3} aria-hidden /> : i + 1}
                    </span>
                    <span className={`whitespace-nowrap ${state === "todo" ? "text-muted" : "text-ink"}`}>{s}</span>
                  </button>
                  {i < steps.length - 1 && <span className={`h-px min-w-3 flex-1 ${i < maxStep ? "bg-ink/40" : "bg-line"}`} aria-hidden />}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="mt-5 rounded-2xl border border-line bg-panel p-4 sm:p-6">
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold text-ink focus:outline-none">
            {["What should we install?", "Tell us about your vehicle", "Where should the technician come?", "When suits you?", "How can we reach you?", "Check your booking request"][step]}
          </h2>

          {step === 0 && (
            <fieldset className="mt-4">
              <legend className="sr-only">Product or service</legend>
              {errors.product && <ErrorText>{errors.product}</ErrorText>}
              <div className="grid gap-2.5 sm:grid-cols-2" aria-invalid={!!errors.product || undefined} tabIndex={errors.product ? -1 : undefined}>
                {installable.map((p) => (
                  <ChoiceCard
                    key={p.slug}
                    name="product"
                    value={p.slug}
                    checked={d.product === p.slug}
                    onChange={(v) => set("product", v)}
                    icon={<CategoryIcon id={p.category} size={20} />}
                    title={productTitle(p)}
                    tag={p.demo ? "Demo" : undefined}
                    text={p.category === "vehicle" && !p.demo ? "Free installation" : undefined}
                  />
                ))}
                <ChoiceCard name="product" value={OWN} checked={d.product === OWN} onChange={(v) => set("product", v)} icon={<Package size={20} aria-hidden />} title="A tracker I already have" text="We'll confirm compatibility and the installation fee" />
              </div>
            </fieldset>
          )}

          {step === 1 && (
            <div className="mt-4 space-y-4">
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-ink">Vehicle type</legend>
                {errors.vehicleType && <ErrorText>{errors.vehicleType}</ErrorText>}
                <div className="grid gap-2.5 sm:grid-cols-2" aria-invalid={!!errors.vehicleType || undefined} tabIndex={errors.vehicleType ? -1 : undefined}>
                  {vehicleTypes.map((v) => (
                    <ChoiceCard key={v.id} name="vehicleType" value={v.id} checked={d.vehicleType === v.id} onChange={(x) => set("vehicleType", x)} icon={v.icon} title={v.label} />
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="make" label="Make" error={errors.make}>
                  <TextInput id="make" placeholder="e.g. Toyota" value={d.make} error={errors.make} onChange={(e) => set("make", e.target.value)} />
                </Field>
                <Field id="vmodel" label="Model" optional>
                  <TextInput id="vmodel" placeholder="e.g. Fielder" value={d.model} error={errors.model} onChange={(e) => set("model", e.target.value)} />
                </Field>
                <Field id="year" label="Year" optional error={errors.year}>
                  <TextInput id="year" inputMode="numeric" maxLength={4} placeholder="e.g. 2016" value={d.year} error={errors.year} onChange={(e) => set("year", e.target.value.replace(/\D/g, ""))} />
                </Field>
                <Field id="reg" label="Registration" optional>
                  <TextInput id="reg" autoCapitalize="characters" placeholder="e.g. KDA 123A" value={d.reg} maxLength={12} error={errors.reg} onChange={(e) => set("reg", e.target.value)} />
                </Field>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="mt-4 space-y-4">
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-ink">Type of location</legend>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {Object.entries(places).map(([id, label]) => (
                    <ChoiceCard key={id} name="place" value={id} checked={d.place === id} onChange={(x) => set("place", x)} title={label} />
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="bcounty" label="County" error={errors.county}>
                  <SelectInput id="bcounty" value={d.county} error={errors.county} onChange={(e) => set("county", e.target.value)}>
                    <option value="">Choose county</option>
                    {counties.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </SelectInput>
                </Field>
                <Field id="btown" label="Town or area" error={errors.town}>
                  <TextInput id="btown" placeholder="e.g. Kilimani" value={d.town} error={errors.town} onChange={(e) => set("town", e.target.value)} />
                </Field>
                <div className="sm:col-span-2">
                  <Field id="address" label="Exact location" error={errors.address} hint="Building, street or landmark, so the technician can find you">
                    <TextInput id="address" value={d.address} error={errors.address} hint="Building, street or landmark, so the technician can find you" onChange={(e) => set("address", e.target.value)} />
                  </Field>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-4 space-y-4">
              <div className="max-w-xs">
                <Field id="date" label="Preferred date" error={errors.date}>
                  <TextInput id="date" type="date" min={isoDay(tomorrow)} max={isoDay(maxDate)} value={d.date} error={errors.date} onChange={(e) => set("date", e.target.value)} />
                </Field>
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-ink">Preferred time</legend>
                {errors.slot && <ErrorText>{errors.slot}</ErrorText>}
                <div className="grid gap-2.5 sm:grid-cols-3" aria-invalid={!!errors.slot || undefined} tabIndex={errors.slot ? -1 : undefined}>
                  {slots.map((s) => (
                    <ChoiceCard key={s.id} name="slot" value={s.id} checked={d.slot === s.id} onChange={(x) => set("slot", x)} title={s.label} text={s.text} />
                  ))}
                </div>
              </fieldset>
              <p className="text-[13px] text-copy">This is a preference. Our team confirms the actual appointment with you.</p>
            </div>
          )}

          {step === 4 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id="bname" label="Full name" error={errors.name}>
                  <TextInput id="bname" autoComplete="name" value={d.name} error={errors.name} onChange={(e) => set("name", e.target.value)} />
                </Field>
              </div>
              <Field id="bphone" label="Phone number" error={errors.phone} hint="Kenyan mobile, e.g. 0712 345 678">
                <TextInput id="bphone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07XX XXX XXX" value={d.phone} error={errors.phone} hint="Kenyan mobile, e.g. 0712 345 678" onChange={(e) => set("phone", e.target.value)} />
              </Field>
              <Field id="bemail" label="Email" error={errors.email} hint="Your booking details and updates go here.">
                <TextInput id="bemail" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={d.email} error={errors.email} hint="Your booking details and updates go here." onChange={(e) => set("email", e.target.value)} />
              </Field>
              {ordersEnabled && (
                <div className="sm:col-span-2">
                  <Field id="border" label="Order reference" optional error={errors.orderRef} hint="If you bought the tracker from our online shop. Use the same email as the order.">
                    <TextInput id="border" autoCapitalize="characters" spellCheck={false} placeholder="PT-ORD-2026-000001" value={d.orderRef} error={errors.orderRef} hint="If you bought the tracker from our online shop. Use the same email as the order." onChange={(e) => set("orderRef", e.target.value.toUpperCase())} className="font-mono tracking-wide" />
                  </Field>
                </div>
              )}
              <div className="sm:col-span-2">
                <Field id="bnotes" label="Notes" optional>
                  <TextArea id="bnotes" maxLength={500} placeholder="Parking, gate access, anything else we should know" value={d.notes} onChange={(e) => set("notes", e.target.value)} />
                </Field>
              </div>
            </div>
          )}

          {step === 5 && !sent && (
            <div className="mt-4 space-y-4">
              <dl className="divide-y divide-line rounded-xl border border-line">
                {summary.map((s) => (
                  <div key={s.label} className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <dt className="text-[13px] font-medium text-muted">{s.label}</dt>
                      <dd className="mt-0.5 break-words text-[15px] text-ink">{s.value || "—"}</dd>
                    </div>
                    <button type="button" onClick={() => goTo(s.step)} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-accent hover:bg-surface">
                      <Pencil size={14} aria-hidden /> Edit<span className="sr-only"> {s.label}</span>
                    </button>
                  </div>
                ))}
              </dl>
              {ordersEnabled ? (
                <p className="flex items-start gap-2 rounded-xl bg-surface px-4 py-3 text-sm text-copy">
                  <Info size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span>This sends a <strong className="text-ink">booking request</strong>. It is not a confirmed appointment until our team confirms the date and time with you.</span>
                </p>
              ) : (
                <PreviewNotice>
                  Online booking isn&apos;t live yet. Submitting <strong>does not book an appointment</strong>; it prepares your request to send to our team on WhatsApp.
                </PreviewNotice>
              )}
              {ordersEnabled && <Turnstile onToken={setTsToken} resetKey={tsReset} />}
              {submitError && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger">{submitError}</p>}
            </div>
          )}

          {step === 5 && sent && booked && (
            <div className="mt-4" role="status">
              <div className="flex items-start gap-3 rounded-xl border border-ok/30 bg-ok-bg p-4">
                <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-ok" aria-hidden />
                <div>
                  <p className="font-semibold text-ok">Booking request received</p>
                  <p className="mt-1 text-[15px] text-ink">
                    Reference <strong className="font-mono">{booked}</strong>. This is a request: <strong>your appointment is not confirmed yet</strong>. Our team will call you to confirm the date, time and technician.
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-copy"><Mail size={15} aria-hidden /> We are emailing the details to {d.email.trim()}.</p>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <Link href={`/track-booking?ref=${encodeURIComponent(booked)}`} className="btn btn-primary rounded-xl"><PackageSearch size={18} aria-hidden /> Track my booking</Link>
                <Link href="/shop" className="btn btn-secondary rounded-xl">Back to the shop</Link>
                <a href={whatsapp(`Hi Protrack GPS, I sent booking request ${booked}.`)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary rounded-xl">
                  <MessageCircle size={18} aria-hidden /> Message us
                </a>
              </div>
            </div>
          )}

          {step === 5 && sent && !booked && (
            <div className="mt-4" role="status">
              <div className="flex items-start gap-3 rounded-xl bg-surface p-4">
                <Info size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                <p className="text-[15px] leading-relaxed text-copy">
                  Your request is ready, but <strong className="text-ink">no appointment has been booked yet</strong>. Send it on WhatsApp and our team will confirm the date and time with you.
                </p>
              </div>
              <pre className="mt-4 whitespace-pre-wrap rounded-xl border border-line p-4 font-sans text-sm leading-relaxed text-ink">{message}</pre>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <a href={whatsapp(message)} target="_blank" rel="noopener noreferrer" className="btn btn-primary rounded-xl">
                  <MessageCircle size={18} aria-hidden /> Send on WhatsApp
                </a>
                <button type="button" onClick={() => setSent(false)} className="btn btn-secondary rounded-xl">
                  <Pencil size={17} aria-hidden /> Change details
                </button>
              </div>
              <p className="mt-3 text-xs text-muted">Your details were not saved anywhere.</p>
            </div>
          )}

          {!(step === 5 && sent) && (
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
              {step > 0 ? (
                <button type="button" onClick={back} className="btn btn-secondary min-h-12 rounded-xl px-5">
                  <ArrowLeft size={18} aria-hidden /> Back
                </button>
              ) : (
                <Link href="/shop" className="inline-flex min-h-12 items-center text-sm font-semibold text-copy hover:text-ink">Cancel</Link>
              )}
              {step < 5 ? (
                <button type="button" onClick={next} className="btn btn-primary min-h-12 rounded-xl px-6">
                  Continue <ArrowRight size={18} aria-hidden />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => (ordersEnabled ? void sendRequest() : setSent(true))}
                  className="btn btn-primary min-h-12 rounded-xl px-6 disabled:cursor-wait disabled:opacity-80"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" aria-hidden /> Sending…
                    </>
                  ) : ordersEnabled ? (
                    "Send request"
                  ) : (
                    "Prepare request"
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Running summary */}
      <aside aria-labelledby="bk-summary" className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 id="bk-summary" className="text-lg font-semibold text-ink">Booking summary</h2>
          <dl className="mt-3 space-y-3">
            {summary.map((s) => (
              <div key={s.label}>
                <dt className="text-[13px] font-medium text-muted">{s.label}</dt>
                <dd className="text-sm text-ink">{s.value || <span className="text-muted">Not chosen yet</span>}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Installation is free with car tracker packages and takes about 30 to 45 minutes.</p>
        </div>
      </aside>
    </div>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-[13px] font-medium text-danger" role="alert">{children}</p>;
}
