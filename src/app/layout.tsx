import type { Metadata, Viewport } from "next";
import { Orbitron } from "next/font/google";
import "./globals.css";

// 점수·레벨 숫자용 게임 글꼴 (영문·숫자 전용, 한글은 Pretendard)
const orbitron = Orbitron({ subsets: ["latin"], weight: ["600", "800", "900"], variable: "--font-orbitron" });
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "해율이의 홈워크 캘린더",
  description: "공부하고 포인트를 모아 킥보드를 사요!",
  appleWebApp: { capable: true, title: "홈워크 캘린더", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#1b2a4a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${orbitron.variable} h-full antialiased`}>
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
