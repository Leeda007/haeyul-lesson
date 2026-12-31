"use client";

import { useState } from "react";
import { LogIn } from "lucide-react";
import { useAuth } from "@/lib/store";
import Maker from "./Maker";
import Scooter from "./Scooter";

/** 가족 계정 로그인 (기기마다 처음 한 번) */
export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("이메일과 비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(true);
    const r = await signIn(email, password);
    setBusy(false);
    if (!r.ok) setError(r.message);
  };

  const input =
    "h-12 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-[16px] text-white placeholder:text-white/40 outline-none focus:border-mint focus:ring-2 focus:ring-mint/30";

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <section className="stage w-full max-w-sm px-6 pb-6 pt-5">
        <div className="relative text-center">
          <p className="font-game text-[11px] font-semibold tracking-[0.2em] text-[#5eead4]">HOMEWORK CALENDAR</p>
          <h1 className="mt-1 text-[22px] font-extrabold">
            해율이의 <span className="holo-text-light">홈워크 캘린더</span>
          </h1>
          <Scooter progress={1} dark moving className="mx-auto my-2 w-56" />
          <p className="text-[14px] text-white/70">가족 계정으로 로그인해 주세요.</p>
        </div>
        <form
          className="relative mt-4 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input
            className={input}
            type="email"
            autoComplete="username"
            placeholder="가족 계정 이메일"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            aria-label="이메일"
          />
          <input
            className={input}
            type="password"
            autoComplete="current-password"
            placeholder="비밀번호"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
            aria-label="비밀번호"
          />
          {error && <p className="text-[13px] font-semibold text-[#fca5a5]">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="btn-game mt-2 flex h-13 items-center justify-center gap-2 bg-mint py-3.5 text-[16px] text-navy [--btn-shadow:#14857b] disabled:opacity-60"
          >
            <LogIn size={18} /> {busy ? "확인 중…" : "로그인"}
          </button>
        </form>
        <p className="relative mt-4 text-center text-[12px] text-white/50">기기마다 처음 한 번만 로그인하면 돼요.</p>
        <Maker className="relative mt-4 text-white/70" />
      </section>
    </div>
  );
}
