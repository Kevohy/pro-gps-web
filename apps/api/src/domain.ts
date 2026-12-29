/*
 * Statuses, labels, permissions and allowed changes.
 * The server is the only place these rules are enforced; pages only display them.
 */

export const ORDER_STATUSES = [
  "received", "awaiting_confirmation", "confirmed", "processing", "ready_for_dispatch", "dispatched",
  "delivered", "installation_scheduled", "installation_completed", "completed", "cancelled", "returned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const BOOKING_STATUSES = [
  "requested", "awaiting_confirmation", "confirmed", "technician_assigned", "rescheduled",
  "in_progress", "completed", "cancelled", "no_show",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "pending", "paid", "partially_paid", "failed", "refunded", "partially_refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type SlotId = "morning" | "midday" | "afternoon";
export const SLOTS: Record<SlotId, string> = {
  morning: "8:00 am – 11:00 am",
  midday: "11:00 am – 2:00 pm",
  afternoon: "2:00 pm – 5:00 pm",
};

export const orderLabel: Record<OrderStatus, string> = {
  received: "Order Received",
  awaiting_confirmation: "Awaiting Confirmation",
  confirmed: "Confirmed",
  processing: "Processing",
  ready_for_dispatch: "Ready for Dispatch",
  dispatched: "Dispatched",
  delivered: "Delivered",
  installation_scheduled: "Installation Scheduled",
  installation_completed: "Installation Completed",
  completed: "Completed",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const orderCustomerText: Record<OrderStatus, string> = {
  received: "We have received your order.",
  awaiting_confirmation: "Our team is checking your order.",
  confirmed: "Your order is confirmed.",
  processing: "We are preparing your order.",
  ready_for_dispatch: "Your order is packed and ready.",
  dispatched: "Your order is on its way.",
  delivered: "Your order has been delivered.",
  installation_scheduled: "Your installation is booked.",
  installation_completed: "Your tracker has been installed.",
  completed: "Your order is complete.",
  cancelled: "This order was cancelled.",
  returned: "This order was returned.",
};

export const bookingLabel: Record<BookingStatus, string> = {
  requested: "Booking Requested",
  awaiting_confirmation: "Awaiting Confirmation",
  confirmed: "Confirmed",
  technician_assigned: "Technician Assigned",
  rescheduled: "Rescheduled",
  in_progress: "Installation in Progress",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No Show",
};

export const bookingCustomerText: Record<BookingStatus, string> = {
  requested: "We have received your booking request. It is not confirmed yet.",
  awaiting_confirmation: "Our team is checking the time you asked for.",
  confirmed: "Your installation appointment is confirmed.",
  technician_assigned: "A technician has been assigned to your installation.",
  rescheduled: "Your appointment has a new date or time.",
  in_progress: "Your installation is in progress.",
  completed: "Your installation is complete.",
  cancelled: "This booking was cancelled.",
  no_show: "We missed you at the appointment. Contact us to book again.",
};

export const paymentLabel: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  pending: "Pending",
  paid: "Paid",
  partially_paid: "Partially Paid",
  failed: "Failed",
  refunded: "Refunded",
  partially_refunded: "Partially Refunded",
};

export const paymentMethodLabel: Record<string, string> = {
  mpesa: "M-PESA",
  card: "Card",
  cash_on_installation: "Pay on installation",
};

/* ---------------- Roles ---------------- */

export const ROLES = ["super_admin", "sales_admin", "finance", "support", "technician"] as const;
export type Role = (typeof ROLES)[number];

export type OrderAction =
  | "mark_awaiting" | "confirm" | "process" | "ready" | "dispatch" | "deliver"
  | "schedule_installation" | "assign_technician" | "complete_installation" | "complete"
  | "cancel" | "return" | "record_payment" | "mark_payment_pending" | "payment_failed" | "refund"
  | "assign_staff" | "send_update" | "add_note" | "resend_confirmation";

export type BookingAction =
  | "mark_awaiting" | "confirm" | "assign_technician" | "reschedule" | "start" | "complete"
  | "cancel" | "no_show" | "add_note" | "resend_confirmation";

/**
 * What each role may do besides order and booking actions. Explicit, least privilege:
 *  - view_customers: see every customer (technicians see only their own jobs' customers)
 *  - export_customers: download customer lists
 *  - view_emails: see the email history (it holds customer addresses)
 *  - view_audit: see the security and activity log
 *  - manage_prices, manage_discounts, manage_staff: change catalogue prices, promo codes, accounts
 */
export type StaffCapability =
  | "view" | "resend_email" | "email_health" | "customer_note"
  | "view_customers" | "export_customers" | "view_emails" | "view_audit"
  | "manage_prices" | "manage_discounts" | "manage_staff";

const orderPerms: Record<Role, OrderAction[] | "all"> = {
  super_admin: "all",
  sales_admin: ["mark_awaiting", "confirm", "process", "ready", "dispatch", "deliver", "schedule_installation", "assign_technician", "complete_installation", "complete", "cancel", "return", "assign_staff", "send_update", "add_note", "resend_confirmation"],
  finance: ["record_payment", "mark_payment_pending", "payment_failed", "refund", "add_note"],
  support: ["mark_awaiting", "schedule_installation", "send_update", "add_note", "resend_confirmation"],
  technician: ["complete_installation", "add_note"],
};

const bookingPerms: Record<Role, BookingAction[] | "all"> = {
  super_admin: "all",
  sales_admin: "all",
  finance: ["add_note"],
  support: ["mark_awaiting", "confirm", "reschedule", "cancel", "add_note", "resend_confirmation"],
  technician: ["start", "complete", "no_show", "add_note"],
};

const capabilities: Record<Role, StaffCapability[]> = {
  super_admin: ["view", "resend_email", "email_health", "customer_note", "view_customers", "export_customers", "view_emails", "view_audit", "manage_prices", "manage_discounts", "manage_staff"],
  sales_admin: ["view", "resend_email", "email_health", "customer_note", "view_customers", "export_customers", "view_emails"],
  finance: ["view", "customer_note", "view_customers", "export_customers"],
  support: ["view", "resend_email", "customer_note", "view_customers", "view_emails"],
  technician: ["view"],
};

export const canOrder = (r: Role, a: OrderAction) => orderPerms[r] === "all" || (orderPerms[r] as OrderAction[]).includes(a);
export const canBooking = (r: Role, a: BookingAction) => bookingPerms[r] === "all" || (bookingPerms[r] as BookingAction[]).includes(a);
export const canDo = (r: Role, c: StaffCapability) => capabilities[r].includes(c);

export function permissionsFor(r: Role) {
  return {
    order: orderPerms[r] === "all" ? "all" : orderPerms[r],
    booking: bookingPerms[r] === "all" ? "all" : bookingPerms[r],
    capabilities: capabilities[r],
  };
}

/* ---------------- Allowed order changes ---------------- */

export type OrderState = {
  status: OrderStatus;
  payment_status: PaymentStatus;
  delivery_method: "delivery" | "collection" | "technician_visit";
  install_required: boolean;
  installation_status: string;
  amount_paid: number;
  amount_refunded: number;
  total: number;
};

const closedOrder = (s: OrderStatus) => s === "completed" || s === "cancelled" || s === "returned";

/** Workflow actions valid for the order's current state (before role checks). */
export function orderActionsFor(o: OrderState): OrderAction[] {
  const s = o.status;
  const a: OrderAction[] = [];
  const visit = o.delivery_method === "technician_visit";
  if (s === "received") a.push("mark_awaiting");
  if (s === "received" || s === "awaiting_confirmation") a.push("confirm");
  if (s === "confirmed") a.push("process");
  if (s === "processing" && !visit) a.push("ready");
  if (s === "ready_for_dispatch") a.push(o.delivery_method === "collection" ? "deliver" : "dispatch");
  if (s === "dispatched") a.push("deliver");

  const inst = o.installation_status;
  if (o.install_required && inst === "to_schedule" && (["confirmed", "processing", "ready_for_dispatch", "delivered"] as OrderStatus[]).includes(s))
    a.push("schedule_installation");
  if (o.install_required && inst === "scheduled" && !closedOrder(s)) a.push("assign_technician");
  if (o.install_required && ["scheduled", "technician_assigned", "in_progress"].includes(inst) && !closedOrder(s)) a.push("complete_installation");

  const fulfilled = o.install_required ? s === "installation_completed" : s === "delivered";
  if (fulfilled && o.payment_status === "paid") a.push("complete");
  if (!closedOrder(s) && s !== "installation_completed") a.push("cancel");
  if (s === "completed" || s === "delivered" || s === "installation_completed") a.push("return");

  const p = o.payment_status;
  if (s !== "cancelled" && !["paid", "refunded", "partially_refunded"].includes(p)) a.push("record_payment");
  if (s !== "cancelled" && (p === "unpaid" || p === "failed")) a.push("mark_payment_pending");
  if (s !== "cancelled" && (p === "unpaid" || p === "pending")) a.push("payment_failed");
  if (o.amount_paid - o.amount_refunded > 0) a.push("refund");
  a.push("assign_staff", "send_update", "add_note", "resend_confirmation");
  return a;
}

export type BookingState = { status: BookingStatus; confirmed_date: string | null; technician_id: string | null };

const activeBooking = (s: BookingStatus) => !["completed", "cancelled", "no_show"].includes(s);

export function bookingActionsFor(b: BookingState): BookingAction[] {
  const s = b.status;
  const a: BookingAction[] = [];
  if (s === "requested") a.push("mark_awaiting");
  if (s === "requested" || s === "awaiting_confirmation") a.push("confirm");
  if (["confirmed", "technician_assigned", "rescheduled"].includes(s)) a.push("assign_technician");
  if (activeBooking(s) && s !== "in_progress") a.push("reschedule");
  if (["confirmed", "technician_assigned", "rescheduled"].includes(s) && b.technician_id) a.push("start");
  if (s === "in_progress" || (["confirmed", "technician_assigned", "rescheduled"].includes(s) && b.technician_id)) a.push("complete");
  if (activeBooking(s)) a.push("cancel");
  if (["confirmed", "technician_assigned", "rescheduled"].includes(s)) a.push("no_show");
  a.push("add_note", "resend_confirmation");
  return a;
}

export const isActiveBooking = activeBooking;
