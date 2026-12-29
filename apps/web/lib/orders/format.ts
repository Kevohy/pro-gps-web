/** Every date and time in the order system is shown in Nairobi time. */
export const TZ = "Africa/Nairobi";

const dateTime = new Intl.DateTimeFormat("en-KE", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const dateOnly = new Intl.DateTimeFormat("en-KE", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const timeOnly = new Intl.DateTimeFormat("en-KE", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const longDate = new Intl.DateTimeFormat("en-KE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortDay = new Intl.DateTimeFormat("en-KE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const ymdParts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export const fmtDateTime = (iso: string) => dateTime.format(new Date(iso));
export const fmtDate = (iso: string) => dateOnly.format(new Date(iso));
export const fmtTime = (iso: string) => timeOnly.format(new Date(iso));

/** Nairobi calendar day (YYYY-MM-DD) of a timestamp. */
export const nairobiDay = (d: Date | string) => ymdParts.format(typeof d === "string" ? new Date(d) : d);

/** "Monday, 5 January 2027" for a YYYY-MM-DD day. */
export const fmtDay = (ymd: string) => longDate.format(new Date(`${ymd}T00:00:00Z`));
export const fmtDayShort = (ymd: string) => shortDay.format(new Date(`${ymd}T00:00:00Z`));

/** Add days to a YYYY-MM-DD day. */
export const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const relative = (iso: string, now = Date.now()) => {
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return fmtDate(iso);
};

export const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString("en-KE")}`;

/** Show only the last digits of a phone number to people who have not verified. */
export const maskPhone = (p: string) => p.replace(/^(\+?\d{3,4})\d+(\d{3})$/, "$1 ••• $2");
