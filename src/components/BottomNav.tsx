"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, ListChecks, Lock, LockOpen, ScrollText } from "lucide-react";
import { useStore } from "@/lib/store";

export default function BottomNav() {
  const pathname = usePathname();
  const { state, unlocked } = useStore();
  const pending = state.requests.filter((r) => r.status === "pending").length;

  const items = [
    { href: "/", label: "홈", Icon: House },
    { href: "/today", label: "할 일", Icon: ListChecks },
    { href: "/calendar", label: "달력", Icon: CalendarDays },
    { href: "/history", label: "기록", Icon: ScrollText },
    { href: "/parent", label: "부모님", Icon: unlocked ? LockOpen : Lock, badge: pending },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-chrome bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-2xl">
        {items.map(({ href, label, Icon, badge }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[12px] font-semibold ${
                  active ? "text-navy" : "text-chrome-dark"
                }`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-full ${active ? "bg-mint-soft text-mint-dark" : ""}`}>
                  <Icon size={22} strokeWidth={2.2} aria-hidden />
                </span>
                {label}
                {!!badge && (
                  <span className="absolute right-[calc(50%-22px)] top-1.5 min-w-5 rounded-full bg-wait px-1.5 text-center text-[11px] leading-5 text-navy">
                    {badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
