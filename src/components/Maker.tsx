import Image from "next/image";

/** 만든이 표시 (화면 맨 아래) */
export default function Maker({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-center justify-center gap-2 text-[13px] font-semibold ${className}`}>
      만든이
      <Image src="/maker-logo.webp" alt="디제이쌤" width={109} height={28} unoptimized />
    </p>
  );
}
