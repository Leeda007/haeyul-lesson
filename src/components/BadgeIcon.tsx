import { BookOpen, Calculator, Crown, Flag, Flame, Lock, Rocket, Trophy, Zap } from "lucide-react";
import type { Badge } from "@/lib/game";

const ICONS = { zap: Zap, flame: Flame, rocket: Rocket, book: BookOpen, calc: Calculator, flag: Flag, trophy: Trophy, crown: Crown };

/** 업적 배지 (잠긴 배지는 회색 자물쇠) */
export default function BadgeIcon({ badge, size = 56 }: { badge: Badge; size?: number }) {
  const Icon = ICONS[badge.icon];
  return (
    <div
      className={`relative flex items-center justify-center rounded-2xl ${badge.unlocked ? "holo shadow-[0_6px_16px_-6px_rgba(139,92,246,0.6)]" : "bg-[#E3E8EE]"}`}
      style={{ width: size, height: size }}
    >
      <div className={`flex items-center justify-center rounded-xl ${badge.unlocked ? "bg-navy/90 text-white" : "text-chrome-dark"}`} style={{ width: size - 10, height: size - 10 }}>
        {badge.unlocked ? <Icon size={size * 0.42} strokeWidth={2.2} /> : <Lock size={size * 0.32} />}
      </div>
    </div>
  );
}
