/*
 * Order, booking and email records as the Protrack API returns them.
 * The API (apps/api) and its PostgreSQL database are the only source of truth;
 * these types only describe the JSON. Statuses are independent: an order can be
 * confirmed while its payment is still unpaid, or paid while installation waits.
 */

export type OrderStatus =
  | "received"
  | "awaiting_confirmation"
  | "confirmed"
  | "processing"
  | "ready_for_dispatch"
  | "dispatched"
  | "delivered"
  | "installation_scheduled"
  | "installation_completed"
  | "completed"
  | "cancelled"
  | "returned";

export type PaymentStatus = "unpaid" | "pending" | "paid" | "partially_paid" | "failed" | "refunded" | "partially_refunded";
export type PaymentMethod = "mpesa" | "card" | "cash_on_installation";
export type DeliveryMethod = "delivery" | "collection" | "technician_visit";
export type DeliveryStatus = "not_started" | "ready" | "dispatched" | "delivered" | "collected" | "not_required";
export type InstallationStatus = "not_required" | "to_schedule" | "scheduled" | "technician_assigned" | "in_progress" | "completed";

export type BookingStatus =
  | "requested"
  | "awaiting_confirmation"
  | "confirmed"
  | "technician_assigned"
  | "rescheduled"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export type EmailStatus = "queued" | "processing" | "accepted" | "delivered" | "failed" | "retrying" | "bounced" | "complaint" | "suppressed";

export type Role = "super_admin" | "sales_admin" | "finance" | "support" | "technician";

export type Staff = { id: string; name: string; role: Role; initials: string; active: boolean };

export type SlotId = "morning" | "midday" | "afternoon";
export type Appointment = { date: string /* YYYY-MM-DD, Nairobi */; slot: SlotId };

export type Address = { county: string; town: string; location: string };
export type Vehicle = { type: string; make: string; model: string; year?: string; reg?: string };

export type OrderItem = { slug: string; name: string; sku: string; packageLabel?: string; qty: number; unitPrice: number; lineTotal: number };

/** One permanent history entry. Never edited or removed. */
export type ActivityEvent = {
  id: string;
  at: string; // ISO (UTC); shown in Africa/Nairobi time
  action: string;
  by: string;
  kind: "status" | "payment" | "note" | "notification" | "assignment" | "installation" | "system";
  from?: string;
  to?: string;
  note?: string;
  /** Staff-only note: never sent to customers. */
  internal?: boolean;
  /** What the customer sees on the tracking page. */
  customerText?: string;
};

export type EmailSummary = {
  id: string;
  category: string;
  categoryLabel?: string;
  audience: "customer" | "admin";
  recipient: string;
  subject: string;
  status: EmailStatus;
  attempts: number;
  lastError?: string;
  providerId?: string;
  createdAt: string;
  updatedAt: string;
  acceptedAt?: string;
  deliveredAt?: string;
  nextAttemptAt?: string;
  orderId?: string;
  bookingId?: string;
  reference?: string;
  resendOf?: string;
};

export type PaymentRecord = { id: string; kind: "payment" | "refund"; amount: number; reference: string; at: string; by: string; note?: string };

export type Order = {
  id: string;
  number: string;
  createdAt: string;
  updatedAt: string;
  source: string;
  customerId: string;
  customer: { name: string; phone: string; email: string };
  address: Address;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  installationFee: number;
  discount: number;
  total: number;
  status: OrderStatus;
  payment: { method: PaymentMethod; status: PaymentStatus; amountPaid: number; amountRefunded: number; records: PaymentRecord[] };
  delivery: { method: DeliveryMethod; status: DeliveryStatus };
  installation: {
    status: InstallationStatus;
    required: boolean;
    choice: "technician" | "later" | "none";
    bookingId?: string;
    bookingNumber?: string;
    confirmed?: Appointment;
    technicianId?: string;
    location: string;
  };
  assignedTo?: string;
  /** The customer's own notes from checkout. */
  notes?: string;
  history: ActivityEvent[];
  emails: EmailSummary[];
  /** Actions this staff member may take now (decided by the server). */
  actions: OrderAction[];
};

export type Booking = {
  id: string;
  number: string;
  createdAt: string;
  updatedAt: string;
  customerId: string;
  customer: { name: string; phone: string; email: string };
  service: string;
  product: string;
  vehicle: Vehicle;
  address: Address & { place: string };
  preferred: Appointment;
  confirmed?: Appointment;
  technicianId?: string;
  status: BookingStatus;
  orderId?: string;
  orderNumber?: string;
  /** The customer's instructions. */
  notes?: string;
  history: ActivityEvent[];
  emails: EmailSummary[];
  actions: BookingAction[];
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  county?: string;
  town?: string;
  createdAt: string;
  notes: { id: string; at: string; by: string; text: string }[];
};

export type AdminNotification = { id: string; type: string; at: string; title: string; lines: string[]; href: string; read: boolean };

export type ActivityEntry = { id: string; at: string; by: string; actorType: "customer" | "staff" | "system"; action: string; entityType?: string; entityId?: string; ref?: string };

export type OrderAction =
  | "mark_awaiting" | "confirm" | "process" | "ready" | "dispatch" | "deliver"
  | "schedule_installation" | "assign_technician" | "complete_installation" | "complete"
  | "cancel" | "return" | "record_payment" | "mark_payment_pending" | "payment_failed" | "refund"
  | "assign_staff" | "send_update" | "add_note" | "resend_confirmation";

export type BookingAction =
  | "mark_awaiting" | "confirm" | "assign_technician" | "reschedule" | "start" | "complete"
  | "cancel" | "no_show" | "add_note" | "resend_confirmation";

export type Me = {
  id: string;
  name: string;
  email: string;
  role: Role;
  initials: string;
  permissions: { order: OrderAction[] | "all"; booking: BookingAction[] | "all"; capabilities: ("view" | "resend_email" | "email_health" | "customer_note" | "view_customers" | "export_customers" | "view_emails" | "view_audit" | "manage_prices" | "manage_discounts" | "manage_staff")[] };
};

/** Everything the admin console shows, as one response from GET /api/admin/snapshot. */
export type AdminSnapshot = {
  generatedAt: string;
  me: Me;
  staff: Staff[];
  orders: Order[];
  bookings: Booking[];
  customers: Customer[];
  notifications: AdminNotification[];
  activity: ActivityEntry[];
};

export type ActionPayload = {
  note?: string;
  reason?: string;
  customerMessage?: string;
  appointment?: Appointment;
  technicianId?: string;
  staffId?: string | null;
  amount?: number;
  reference?: string;
  vehicle?: Vehicle;
};

/* ---------------- What customers see ---------------- */

export type TimelineEntry = { at: string; status: string | null; label: string; message: string };

export type CustomerOrder = {
  reference: string;
  createdAt: string;
  status: OrderStatus;
  statusLabel: string;
  customer: { name: string; email: string; phone: string };
  address: Address;
  items: { slug: string; name: string; option?: string; qty: number; unitPrice: number; lineTotal: number }[];
  subtotal: number;
  deliveryFee: number;
  installationFee: number;
  discount: number;
  total: number;
  payment: { method: PaymentMethod; status: PaymentStatus; statusLabel: string; amountPaid: number };
  delivery: { method: DeliveryMethod; status: DeliveryStatus };
  installation: { required: boolean; status: InstallationStatus; choice: string; bookingReference?: string; appointment?: Appointment; technician?: string };
  notes?: string;
  timeline: TimelineEntry[];
  canRequestCancel: boolean;
};

export type CustomerBooking = {
  reference: string;
  createdAt: string;
  status: BookingStatus;
  statusLabel: string;
  customer: { name: string; email: string; phone: string };
  service: string;
  vehicle: Vehicle;
  address: Address & { place: string };
  preferred: Appointment;
  confirmed?: Appointment;
  technician?: string;
  orderReference?: string;
  instructions?: string;
  timeline: TimelineEntry[];
};
