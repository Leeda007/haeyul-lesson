# 해율이의 홈워크 캘린더

공부하고 포인트를 모아 킥보드(35점 = 35만 원)를 사는 웹앱이에요. 기획은 [PRD.md](PRD.md)에 있어요.

## 실행

```bash
npm install
cp .env.example .env.local   # Supabase URL과 anon(publishable) 키를 채워요
npm run dev
```

브라우저에서 http://localhost:3000 을 열어요. `.env.local`이 비어 있으면 이 기기에만 저장하는 "혼자 모드"로 동작해요.

## Supabase 설정

1. Supabase 프로젝트를 만들고 SQL Editor에서 [supabase/schema.sql](supabase/schema.sql)을 실행해요.
2. Authentication → Users에서 가족 계정을 만들어요 (Auto Confirm User 체크).
3. Project Settings → API의 URL과 anon(publishable) 키를 `.env.local`에 넣어요.

## 현재 상태

- 화면, 포인트 규칙, 게임 요소, 네오크롬 킥보드
- Supabase 가족 계정 로그인, 기기 간 실시간 동기화
- 다음 예정: Vercel 배포, 푸시 알림, 앱 아이콘
