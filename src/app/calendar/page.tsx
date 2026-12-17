import CalendarView from "@/views/CalendarView";

// 이 화면은 기록을 불러온 뒤 브라우저에서만 그려지므로 instant-navigation 검사를 건너뛴다
export const instant = false;

export default function Page() {
  return <CalendarView />;
}
