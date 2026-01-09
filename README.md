# Attendance Email & Government Notice System v1.0

기업 출석 이메일 자동화 및 정부 공고 실시간 모니터링 시스템

## 주요 기능

### 1. 출석 이메일 자동화 (Home > 출석 이메일 알리미)
- Excel 파일 업로드를 통한 출석 현황 관리
- 결석/조퇴 사원 자동 감지
- 이메일 템플릿 생성 및 미리보기

### 2. 정부 공고 크롤링 (HR > 정부 공고)
- 수동 게시판 크롤링
- 게시판 추가/삭제 관리
- AI 기반 게시판 선택자 자동 분석
- 공고 히스토리 관리

### 3. 실시간 정부 공고 알리미 (HR > 실시간 정부 공고 알리미) - v1.0
- 10분 간격 자동 크롤링
- 신규 공고 실시간 감지 및 알림
- 히스토리 기반 중복 제거
- 공고 확인 처리 및 자동 정리 (30일)
- 모니터링 상태 영속성 (서버 재시작 후에도 유지)

## 기술 스택

- **Framework**: Next.js 16.1.1 (App Router, Turbopack)
- **Database**: Prisma ORM + SQLite
- **Scheduling**: node-cron
- **Web Scraping**: Cheerio
- **AI**: Claude API (게시판 선택자 자동 분석)
- **Animations**: Framer Motion
- **Styling**: Tailwind CSS

## 주요 성능 개선

### v1.0에서 구현된 최적화
1. **N+1 Query 해결**: 배치 쿼리를 통한 DB 호출 30-50배 감소
2. **Concurrent Start Prevention**: 중복 크론 잡 생성 방지
3. **URL Fallback Mechanism**: href 없는 게시판에 대한 자동 대응
4. **Transaction-based Updates**: 데이터 일관성 보장

## 프로젝트 구조

\`\`\`
attendance-email-app/
├── app/
│   ├── api/                    # API Routes
│   │   ├── realtime-boards/    # 게시판 관리 API
│   │   ├── realtime-monitor/   # 모니터링 API
│   │   └── debug/              # 디버그 API
│   ├── home/                   # 출석 이메일 페이지
│   └── hr/                     # HR 관련 페이지
│       ├── government-notice/  # 정부 공고 (수동)
│       └── realtime-notice/    # 실시간 알리미 (자동)
├── components/                 # 재사용 컴포넌트
├── lib/
│   ├── prisma.ts              # Prisma Client
│   └── realtime-monitor.ts    # 모니터링 핵심 로직
├── prisma/
│   ├── schema.prisma          # DB 스키마
│   └── dev.db                 # SQLite DB
└── public/                    # 정적 파일
\`\`\`

## 데이터베이스 스키마

### 실시간 모니터링 관련 테이블
- \`realtime_board_urls\`: 모니터링할 게시판 목록
- \`realtime_board_selectors\`: AI 분석된 CSS 선택자
- \`realtime_post_snapshots\`: 공고 히스토리 (isNew 플래그 포함)
- \`realtime_monitoring_config\`: 모니터링 상태 영속화

## 설치 및 실행

### 필수 요구사항
- Node.js 18 이상
- npm 또는 yarn

### 설치
\`\`\`bash
npm install
\`\`\`

### 환경 변수 설정
\`.env\` 파일 생성:
\`\`\`env
DATABASE_URL="file:./prisma/dev.db"
ANTHROPIC_API_KEY="your-claude-api-key"
\`\`\`

### DB 마이그레이션
\`\`\`bash
npx prisma migrate dev
\`\`\`

### 개발 서버 실행
\`\`\`bash
npm run dev
\`\`\`

브라우저에서 http://localhost:3000 접속

## 주요 API 엔드포인트

### 실시간 모니터링
- \`POST /api/realtime-monitor/toggle\` - 모니터링 시작/중지
- \`GET /api/realtime-monitor/status\` - 모니터링 상태 조회
- \`GET /api/realtime-monitor/new-notices\` - 신규 공고 목록
- \`POST /api/realtime-monitor/mark-read\` - 공고 확인 처리

### 게시판 관리
- \`GET /api/realtime-boards\` - 게시판 목록
- \`POST /api/realtime-boards\` - 게시판 추가
- \`DELETE /api/realtime-boards?id={id}\` - 게시판 삭제
- \`POST /api/realtime-boards/analyze\` - AI 선택자 분석

## 실시간 모니터링 작동 원리

1. **게시판 등록**: AI가 자동으로 CSS 선택자 분석
2. **즉시 크롤링**: 등록 직후 첫 크롤링 실행
3. **스케줄링**: node-cron으로 10분마다 자동 실행
4. **신규 감지**: 제목 기반 히스토리 비교
5. **상태 관리**: DB에 isNew 플래그 저장
6. **자동 정리**: 30일 이상 미노출 공고 자동 삭제

## 알려진 제한사항

### v1.0
- JavaScript 기반 SPA 게시판은 크롤링 불가 (SSR만 지원)
- href 없는 게시판의 경우 게시판 메인 URL 제공
- 크롤링 간격 10분 고정 (조정 불가)

## 향후 계획 (v1.1+)

**Note**: v1.0은 아카이브되었으며, 실시간 알리미 기능은 폐기 예정입니다.

## 라이선스

This project is for internal use only.

## 기여자

- Developer: Dylan
- AI Assistant: Claude Sonnet 4.5

---

**Version**: 1.0  
**Release Date**: 2026-01-09  
**Status**: Archived
