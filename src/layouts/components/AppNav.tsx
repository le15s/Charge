"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UnreadBadge } from "./CommunityTabs";
import { FiBookOpen, FiBox, FiActivity, FiCalendar, FiClock, FiCoffee, FiGrid, FiHome, FiMapPin, FiMessageSquare, FiMoreHorizontal, FiSettings } from "react-icons/fi";

export const APP_NAV = [
  { href: "/dashboard", label: "Home", icon: FiHome },
  { href: "/workouts", label: "Workouts", icon: FiGrid },
  { href: "/food", label: "Food", icon: FiCoffee },
  { href: "/stock", label: "Stock", icon: FiBox },
  { href: "/community", label: "Community", icon: FiMessageSquare },
  { href: "/body", label: "Body", icon: FiActivity },
  { href: "/plan", label: "Plan", icon: FiCalendar },
  { href: "/history", label: "History", icon: FiClock },
  { href: "/exercises", label: "Exercises", icon: FiBookOpen },
  { href: "/gyms", label: "Gyms", icon: FiMapPin },
  { href: "/settings", label: "Settings", icon: FiSettings },
];
/** What the phone's bottom bar shows. Everything else lives under "More". */
const MOBILE = [...APP_NAV.slice(0, 5), { href: "/more", label: "More", icon: FiMoreHorizontal }];
const MORE_PATHS = ["/more", "/body", "/plan", "/history", "/exercises", "/gyms", "/settings"];

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/") || (href === "/workouts" && path.startsWith("/programs"));

export function SideNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="space-y-0.5">
      {APP_NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(path, href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 px-3 py-2 text-[0.95rem] font-medium transition-colors ${active ? "bg-primary text-[color:var(--sk-ink)] dark:bg-darkmode-primary" : "text-text-dark hover:bg-light dark:text-darkmode-text-dark dark:hover:bg-darkmode-light"}`}>
            <Icon className="text-lg" aria-hidden /><span>{label}</span>{href === "/community" && <UnreadBadge className="ml-auto" />}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  const items = MOBILE;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] dark:border-darkmode-border dark:bg-darkmode-card lg:hidden">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/more" ? MORE_PATHS.some((m) => isActive(path, m)) : isActive(path, href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`relative flex flex-col items-center gap-0.5 pb-2 pt-3 text-xs font-medium transition-colors ${active ? "text-text-dark dark:text-darkmode-text-dark" : "text-text-light dark:text-darkmode-text-light"}`}>
            {active && <span aria-hidden className="absolute inset-x-3 top-0 h-[2px] bg-primary dark:bg-darkmode-primary" />}
            <span className="relative"><Icon className="text-xl" aria-hidden />{href === "/community" && <UnreadBadge className="absolute -right-2.5 -top-1.5 !min-w-[1rem] !text-[10px] !leading-4" />}</span>{label}
          </Link>
        );
      })}
    </nav>
  );
}
