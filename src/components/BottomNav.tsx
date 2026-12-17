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
    <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <ul className="mx-auto flex max-w-md rounded-[22px] bg-navy/95 p-1.5 shadow-[0_12px_30px_-10px_rgba(14,23,48,0.7)] ring-1 ring-white/10 backdrop-blur">
        {items.map(({ href, label, Icon, badge }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={`relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-bold transition ${
                  active ? "bg-white/10 text-[#5eead4]" : "text-white/55"
                }`}
              >
                <span className={`flex h-7 w-10 items-center justify-center ${active ? "drop-shadow-[0_0_8px_rgba(46,196,182,0.8)]" : ""}`}>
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
