"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountIcon, HistoryIcon, TodayIcon } from "./Icons";

const TABS = [
  { href: "/", label: "Today", Icon: TodayIcon },
  { href: "/history", label: "History", Icon: HistoryIcon },
  { href: "/account", label: "Account", Icon: AccountIcon },
];

export function TabBar() {
  const path = usePathname();
  if (["/onboarding", "/signup", "/signin"].some((p) => path.startsWith(p))) return null;
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`tab${active ? " tab-active" : ""}`} aria-current={active ? "page" : undefined}>
            <Icon size={22} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
