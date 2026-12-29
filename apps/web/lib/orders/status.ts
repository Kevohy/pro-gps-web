import { fmtDay } from "@/lib/orders/format";
import type {
  BookingAction,
  BookingStatus,
  CustomerBooking,
  CustomerOrder,
  DeliveryMethod,
  DeliveryStatus,
  EmailStatus,
  InstallationStatus,
  OrderAction,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Role,
  SlotId,
} from "@/lib/orders/types";

/*
 * Labels and colours only. Which actions are allowed, and for whom, is decided by
 * the API on the server and sent with each record (`actions`).
 */

/** Badge colour families. Each maps to light and dark styles in StatusBadge. */
export type Tone = "neutral" | "info" | "brand" | "progress" | "ok" | "warn" | "danger";

export const orderStatus: Record<OrderStatus, { label: string; tone: Tone; customer: string }> = {
  received: { label: "Order Received", tone: "info", customer: "We have received your order." },
  awaiting_confirmation: { label: "Awaiting Confirmation", tone: "warn", customer: "Our team is checking your order." },
  confirmed: { label: "Confirmed", tone: "brand", customer: "Your order is confirmed." },
  processing: { label: "Processing", tone: "progress", customer: "We are preparing your order." },
  ready_for_dispatch: { label: "Ready for Dispatch", tone: "progress", customer: "Your order is packed and ready." },
  dispatched: { label: "Dispatched", tone: "progress", customer: "Your order is on its way." },
  delivered: { label: "Delivered", tone: "ok", customer: "Your order has been delivered." },
  installation_scheduled: { label: "Installation Scheduled", tone: "brand", customer: "Your installation is booked." },
  installation_completed: { label: "Installation Completed", tone: "ok", customer: "Your tracker has been installed." },
  completed: { label: "Completed", tone: "ok", customer: "Your order is complete." },
  cancelled: { label: "Cancelled", tone: "danger", customer: "This order was cancelled." },
  returned: { label: "Returned", tone: "neutral", customer: "This order was returned." },
};

export const paymentStatus: Record<PaymentStatus, { label: string; tone: Tone }> = {
  unpaid: { label: "Unpaid", tone: "warn" },
  pending: { label: "Pending", tone: "info" },
  paid: { label: "Paid", tone: "ok" },
  partially_paid: { label: "Partially Paid", tone: "warn" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
  partially_refunded: { label: "Partially Refunded", tone: "neutral" },
};

export const paymentMethod: Record<PaymentMethod, string> = {
  mpesa: "M-PESA",
  card: "Card",
  cash_on_installation: "Pay on installation",
};

export const deliveryMethod: Record<DeliveryMethod, string> = {
  delivery: "Delivery",
  collection: "Collection",
  technician_visit: "Technician visit",
};

export const deliveryStatus: Record<DeliveryStatus, { label: string; tone: Tone }> = {
  not_started: { label: "Not started", tone: "neutral" },
  ready: { label: "Ready", tone: "progress" },
  dispatched: { label: "Dispatched", tone: "progress" },
  delivered: { label: "Delivered", tone: "ok" },
  collected: { label: "Collected", tone: "ok" },
  not_required: { label: "Not required", tone: "neutral" },
};

export const installationStatus: Record<InstallationStatus, { label: string; tone: Tone }> = {
  not_required: { label: "Not required", tone: "neutral" },
  to_schedule: { label: "To schedule", tone: "warn" },
  scheduled: { label: "Scheduled", tone: "brand" },
  technician_assigned: { label: "Technician assigned", tone: "brand" },
  in_progress: { label: "In progress", tone: "progress" },
  completed: { label: "Completed", tone: "ok" },
};

export const bookingStatus: Record<BookingStatus, { label: string; tone: Tone; customer: string }> = {
  requested: { label: "Booking Requested", tone: "info", customer: "We have received your booking request. It is not confirmed yet." },
  awaiting_confirmation: { label: "Awaiting Confirmation", tone: "warn", customer: "Our team is checking the time you asked for." },
  confirmed: { label: "Confirmed", tone: "brand", customer: "Your installation appointment is confirmed." },
  technician_assigned: { label: "Technician Assigned", tone: "brand", customer: "A technician has been assigned to your installation." },
  rescheduled: { label: "Rescheduled", tone: "warn", customer: "Your appointment has a new date or time." },
  in_progress: { label: "Installation in Progress", tone: "progress", customer: "Your installation is in progress." },
  completed: { label: "Completed", tone: "ok", customer: "Your installation is complete." },
  cancelled: { label: "Cancelled", tone: "danger", customer: "This booking was cancelled." },
  no_show: { label: "No Show", tone: "neutral", customer: "We missed you at the appointment. Contact us to book again." },
};

export const emailStatus: Record<EmailStatus, { label: string; tone: Tone }> = {
  queued: { label: "Queued", tone: "info" },
  processing: { label: "Processing", tone: "progress" },
  accepted: { label: "Accepted by SES", tone: "brand" },
  delivered: { label: "Delivered", tone: "ok" },
  failed: { label: "Failed", tone: "danger" },
  retrying: { label: "Retrying", tone: "warn" },
  bounced: { label: "Bounced", tone: "danger" },
  complaint: { label: "Complaint", tone: "danger" },
  suppressed: { label: "Suppressed", tone: "neutral" },
};

export const slots: Record<SlotId, { label: string; time: string }> = {
  morning: { label: "Morning", time: "8:00 am – 11:00 am" },
  midday: { label: "Midday", time: "11:00 am – 2:00 pm" },
  afternoon: { label: "Afternoon", time: "2:00 pm – 5:00 pm" },
};

export const roles: Record<Role, string> = {
  super_admin: "Super Administrator",
  sales_admin: "Sales Administrator",
  finance: "Finance Officer",
  support: "Customer Support",
  technician: "Installation Technician",
};

/* ---------------- Action labels ---------------- */

export const actionLabels: Record<OrderAction, string> = {
  mark_awaiting: "Mark awaiting confirmation",
  confirm: "Confirm order",
  process: "Start processing",
  ready: "Mark ready for dispatch",
  dispatch: "Mark as dispatched",
  deliver: "Mark as delivered",
  schedule_installation: "Schedule installation",
  assign_technician: "Assign technician",
  complete_installation: "Mark installation completed",
  complete: "Complete order",
  cancel: "Cancel order",
  return: "Mark as returned",
  refund: "Record refund",
  record_payment: "Record verified payment",
  mark_payment_pending: "Mark payment pending",
  payment_failed: "Mark payment failed",
  assign_staff: "Assign staff",
  send_update: "Send customer update",
  add_note: "Add internal note",
  resend_confirmation: "Resend confirmation email",
};

export const bookingActionLabels: Record<BookingAction, string> = {
  mark_awaiting: "Mark awaiting confirmation",
  confirm: "Confirm booking",
  assign_technician: "Assign technician",
  reschedule: "Reschedule",
  start: "Start installation",
  complete: "Mark completed",
  cancel: "Cancel booking",
  no_show: "Mark no show",
  add_note: "Add internal note",
  resend_confirmation: "Resend confirmation email",
};

/** Sensitive actions ask for confirmation first. */
export const sensitive: OrderAction[] = ["cancel", "refund", "return", "payment_failed", "complete"];

/* ---------------- Customer timeline ---------------- */

export type TimelineStep = { status: string; label: string; state: "done" | "current" | "upcoming"; at?: string };

/** The stages a customer sees, adapted to how the order is fulfilled. */
export function customerStages(o: CustomerOrder): OrderStatus[] {
  const stages: OrderStatus[] = ["received", "confirmed", "processing"];
  if (o.delivery.method === "delivery") stages.push("ready_for_dispatch", "dispatched", "delivered");
  if (o.delivery.method === "collection") stages.push("ready_for_dispatch", "delivered");
  if (o.installation.required) stages.push("installation_scheduled", "installation_completed");
  stages.push("completed");
  return stages;
}

export const stageLabel = (o: CustomerOrder, s: OrderStatus) => {
  if (o.delivery.method === "collection" && s === "ready_for_dispatch") return "Ready for Collection";
  if (o.delivery.method === "collection" && s === "delivered") return "Collected";
  return orderStatus[s].label;
};

export function customerTimeline(o: CustomerOrder): TimelineStep[] {
  const stages = customerStages(o);
  const reachedAt = new Map<string, string>();
  for (const e of o.timeline) if (e.status) reachedAt.set(e.status, e.at);
  reachedAt.set("received", o.createdAt);
  const current: OrderStatus = o.status === "awaiting_confirmation" ? "received" : o.status;
  const idx = stages.indexOf(current);
  return stages.map((s, i) => ({
    status: s,
    label: stageLabel(o, s),
    state: idx === -1 ? (reachedAt.has(s) ? "done" : "upcoming") : i < idx ? "done" : i === idx ? "current" : "upcoming",
    at: reachedAt.get(s),
  }));
}

export function bookingTimeline(b: CustomerBooking): TimelineStep[] {
  const ended = b.status === "cancelled" || b.status === "no_show";
  const stages: BookingStatus[] = ended ? ["requested", b.status] : ["requested", "confirmed", "technician_assigned", "in_progress", "completed"];
  const reachedAt = new Map<string, string>();
  for (const e of b.timeline) if (e.status) reachedAt.set(e.status, e.at);
  reachedAt.set("requested", b.createdAt);
  const current: BookingStatus =
    b.status === "awaiting_confirmation" ? "requested" : b.status === "rescheduled" ? (b.technician ? "technician_assigned" : "confirmed") : b.status;
  const idx = stages.indexOf(current);
  return stages.map((s, i) => ({
    status: s,
    label: bookingStatus[s].label,
    state: i < idx ? "done" : i === idx ? "current" : "upcoming",
    at: reachedAt.get(s),
  }));
}

/** What happens next, in the customer's words. */
export function nextStep(o: CustomerOrder): string {
  switch (o.status) {
    case "received":
    case "awaiting_confirmation":
      return "Our team will call you to confirm your order, usually within one working day.";
    case "confirmed":
      return o.installation.required ? "We will prepare your tracker and contact you about installation." : "We will prepare your order.";
    case "processing":
      return o.installation.required ? "We will confirm your installation date with you." : "Your order will be ready for dispatch soon.";
    case "ready_for_dispatch":
      return o.delivery.method === "collection" ? "Your order is ready to collect. We will tell you where." : "Your order will be sent out shortly.";
    case "dispatched":
      return "Your order is on the way. Keep your phone nearby.";
    case "delivered":
      return o.installation.required ? "We will book your installation with you." : "Enjoy your tracker. Contact us if you need help.";
    case "installation_scheduled":
      return o.installation.appointment
        ? `Our technician will come on ${fmtDay(o.installation.appointment.date)}, ${slots[o.installation.appointment.slot].time}.`
        : "We will confirm the time of your installation.";
    case "installation_completed":
      return "Your tracker is installed. We are closing your order.";
    case "completed":
      return "Your order is complete. Download the Protrack app to start tracking.";
    case "cancelled":
      return "This order is cancelled. Contact us if this is unexpected.";
    case "returned":
      return "This order was returned. Contact us about any refund.";
  }
}

export function bookingNextStep(b: CustomerBooking): string {
  switch (b.status) {
    case "requested":
    case "awaiting_confirmation":
      return "This is a request, not a confirmed appointment yet. Our team will call you to confirm the date and time.";
    case "confirmed":
    case "rescheduled":
    case "technician_assigned":
      return b.confirmed ? `Please have the vehicle ready on ${fmtDay(b.confirmed.date)}, ${slots[b.confirmed.slot].time}.` : "We will confirm the time with you.";
    case "in_progress":
      return "Our technician is working on your vehicle.";
    case "completed":
      return "Your installation is complete. Download the Protrack app to start tracking.";
    case "cancelled":
      return "This booking is cancelled. Contact us to book a new time.";
    case "no_show":
      return "We missed you at the appointment. Contact us to book again.";
  }
}
