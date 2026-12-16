import { BookOpen, Inbox, LayoutDashboard } from "lucide-react";

export const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/tickets", label: "Tickets", icon: Inbox },
  { href: "/dashboard/kb", label: "Knowledge base", icon: BookOpen },
];

/** "/dashboard" is active only on itself; others also match their sub-pages. */
export function isActive(pathname, href) {
  return href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}
