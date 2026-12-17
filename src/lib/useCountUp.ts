"use client";

import { useEffect, useRef, useState } from "react";

/** 숫자가 이전 값에서 새 값으로 부드럽게 바뀌게 한다 */
export function useCountUp(target: number, from: number, duration = 1000) {
  const [value, setValue] = useState(from);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [target, from, duration]);

  return value;
}
