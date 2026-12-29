/**
 * Online orders, bookings, tracking and the admin console.
 *
 * On in local development. A production build turns them on only with
 * NEXT_PUBLIC_ORDERS_ENABLED=1 (a public, non-secret build argument), after the
 * API, database and email settings are in place. While off, the checkout keeps
 * its WhatsApp hand-off and /admin, /track-order and /track-booking return 404.
 *
 * Security never depends on this switch: every order, tracking and admin request
 * is checked by the API on the server (sessions, codes, roles).
 */
export const ordersEnabled = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ORDERS_ENABLED === "1";
