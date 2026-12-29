import { Boxes, CalendarCheck, ChartColumn, LayoutDashboard, MessagesSquare, Settings, ShoppingCart, Users, Wallet, type LucideIcon } from "lucide-react";

/*
 * Admin navigation. Items with `href` work in this phase. Items without one
 * are planned modules: shown greyed with a "Planned" tag, never as dead links.
 */

export type NavLink = { label: string; href?: string };
/** `cap`: shown only to roles the server gives that permission (the server enforces it too). */
export type NavGroup = { label: string; icon: LucideIcon; href?: string; items?: NavLink[]; cap?: string };

export const adminNav: NavGroup[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin" },
  {
    label: "Sales",
    icon: ShoppingCart,
    items: [
      { label: "All Orders", href: "/admin/orders" },
      { label: "New Orders", href: "/admin/orders?status=new" },
      { label: "Processing", href: "/admin/orders?status=processing" },
      { label: "Completed", href: "/admin/orders?status=completed" },
      { label: "Cancelled", href: "/admin/orders?status=cancelled" },
      { label: "Returns and Refunds", href: "/admin/orders?status=returns" },
    ],
  },
  {
    label: "Bookings",
    icon: CalendarCheck,
    items: [
      { label: "All Bookings", href: "/admin/bookings" },
      { label: "Pending Bookings", href: "/admin/bookings?status=pending" },
      { label: "Scheduled Installations", href: "/admin/bookings?status=scheduled" },
      { label: "Completed Installations", href: "/admin/bookings?status=completed" },
      { label: "Booking Calendar", href: "/admin/bookings?view=calendar" },
    ],
  },
  {
    label: "Catalogue",
    icon: Boxes,
    items: [{ label: "Products" }, { label: "Categories" }, { label: "Inventory" }, { label: "Discounts and Promotions" }],
  },
  {
    label: "Customers",
    icon: Users,
    items: [
      { label: "All Customers", href: "/admin/customers" },
      { label: "Customer History", href: "/admin/customers?sort=recent" },
    ],
  },
  {
    label: "Finance",
    icon: Wallet,
    items: [{ label: "Payments" }, { label: "Pending Payments", href: "/admin/orders?payment=pending" }, { label: "Transactions" }, { label: "Refunds" }],
  },
  {
    label: "Communication",
    icon: MessagesSquare,
    cap: "view_emails",
    items: [
      { label: "Email Dashboard", href: "/admin/communication" },
      { label: "Email History", href: "/admin/communication?tab=history" },
      { label: "Failed Emails", href: "/admin/communication?tab=failed" },
      { label: "Pending Emails", href: "/admin/communication?tab=pending" },
      { label: "Email Templates", href: "/admin/communication?tab=templates" },
      { label: "Infrastructure Health", href: "/admin/communication?tab=health" },
      { label: "Notifications", href: "/admin/notifications" },
    ],
  },
  { label: "Reports", icon: ChartColumn, items: [{ label: "Sales Reports" }, { label: "Product Reports" }, { label: "Booking Reports" }] },
  {
    label: "Settings",
    icon: Settings,
    items: [
      { label: "General Settings" },
      { label: "Payment Settings" },
      { label: "Notification Settings", href: "/admin/notifications?tab=preferences" },
      { label: "Delivery Settings" },
      { label: "Users and Permissions" },
      { label: "Activity Logs", href: "/admin/activity" },
    ],
  },
];

