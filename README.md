# Kickoff — 축구 클럽 출석·지각비 관리 (v2.3.0)

Cloudflare Workers + D1 공유 서버용 독립 프로젝트입니다. 기존 Lovable 사이트를 자동 수정하거나 데이터를 이전하지 않습니다. HTML/CSS/JavaScript와 서버 API를 포함합니다.

## 요금 규정

| 지각 구간 | 분당 요금 | 구간 끝 누적 |
|---|---:|---:|
| 1–10분 | $0.50 | $5 |
| 11–20분 | $1.00 | $15 |
| 21–30분 | $1.50 | $30 |
| 31–60분 | $2.00 | $90 |

각 구간의 분수만큼 누진 합산합니다. 1분 미만은 올림. 참석자는 $30 상한이 없고 60분까지만 누적합니다. 승인 불참 $0, 무단 불참 $30. 미도착 상태는 출석 마감까지 예상 금액이며 60분 이후에는 $90으로 유지되다가, 마감 이후 미도착이면 무단 불참비 $30으로 변경됩니다. 기본 출석 마감은 집합 후 120분이며 관리자가 60–360분으로 설정할 수 있습니다. 장시간 지각보다 무단 불참비가 낮으므로 클럽 운영 규정에 맞는지 확인하세요.

## 배포 (GitHub Pages + Cloudflare Worker)

화면(`public/`)은 GitHub Pages, 서버 API(`/api/`)와 D1 DB는 Cloudflare Worker에서 돌아갑니다. `main`에 push하면 `.github/workflows/deploy.yml`이 테스트 → Worker 배포 → Pages 배포를 순서대로 실행하고, Pages 화면의 `config.js`에 Worker 주소를 자동으로 넣습니다.

처음 한 번만:

1. **Pages 켜기** — repo Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. **Cloudflare API 토큰** — Cloudflare 대시보드 → My Profile → API Tokens → Create Token → "Edit Cloudflare Workers" 템플릿에 권한 **Account · D1 · Edit** 추가 → 생성된 토큰을 repo Settings → Secrets and variables → Actions에 `CLOUDFLARE_API_TOKEN`으로 저장.
3. **관리자 비밀키** — `openssl rand -hex 32` 값을 암호 관리자에 보관하고 같은 곳에 `ADMIN_SECRET`으로 저장. (32자 이상 영문·숫자·`-`·`_`)
4. Actions 탭에서 **Deploy** 워크플로를 Run workflow(또는 새 push).

접속 주소: `https://shrlak.github.io/kickoff-fee-server/`. Worker 주소는 Actions 실행 요약에 표시됩니다. 다른 도메인에서 화면을 띄우려면 `wrangler.jsonc`의 `ALLOWED_ORIGINS`에 추가하세요. 토큰이 여러 Cloudflare 계정에 접근하면 `CLOUDFLARE_ACCOUNT_ID` 시크릿도 추가하세요.

D1 DB `kickoff-fees`는 이미 만들어져 있고 `wrangler.jsonc`에 ID가 들어 있습니다.

## 로컬 실행

`npm install` 후 `cp .dev.vars.example .dev.vars`, `.dev.vars`의 관리자 비밀키를 별도의 테스트용 랜덤 키로 변경하세요. `npm run db:local`, `npm run dev` 순서로 실행하세요. Wrangler가 DB ID 자리표시자를 거부하면 4단계에서 만든 실제 ID를 설정하세요. 로컬 DB와 배포 DB는 별개입니다.

## 운영 방법

1. 관리자가 로그인하여 회원 이름을 등록하고 각 회원의 개인 로그인 코드를 비공개로 전달합니다. 코드 분실 시 관리자가 재발급하면 이전 코드는 무효화됩니다.
2. 매주 경기 날짜, 집합 시간(미국 동부시간), 주소, 위도·경도, 감지 반경(기본 100m), 출석 가능 시간대를 설정합니다. 미국 주소 검색은 미국 Census 지오코더를 이용하며 검색이 실패할 경우 직접 좌표를 입력하고 지도 링크에서 확인하세요. 경기 시작 전이고 출석 기록이 없는 경우에만 기존 일정 수정이 허용됩니다.
3. 회원은 동일한 HTTPS 주소에서 개인 코드로 접속한 후 경기 선택 및 GPS 자동 출석 시작을 누릅니다. 위치 접근을 허용하고 웹페이지를 열어 두세요. 거리와 GPS 정확도를 서버에서 검증하고 서버 수신 시각을 최초 도착 시각으로 기록합니다. 동일 경기·회원의 중복 기록은 방지합니다. GPS 실패 시 관리자가 발급하는 5분 유효 현장 코드를 입력하거나 관리자에게 정정을 요청합니다. 현장 코드는 QR 이미지가 아닌 직접 입력 방식입니다.
4. GPS·현장 코드를 쓰지 않은 회원은 관리자가 "선택 경기 출석 현황"에서 회원 줄의 **지각 바를 드래그**해 늦은 분을 표시합니다 (0–60분, 60 = 60분 이상). 손을 떼면 저장되고, 드래그 중에 예상 금액이 바로 보입니다. 요금은 집합 시각 기준으로 자동 계산됩니다.
5. 관리자는 전체 출석, 예상 지각비, 확정 지각비, 납부액을 볼 수 있으며 15초마다 서버 상태를 다시 조회합니다. 회원은 본인 기록과 공통 경기 정보만 조회합니다. 납부액 입력은 실제 결제가 아닌 장부 기록입니다.
6. CSV와 서버 JSON 백업은 관리자만 다운로드합니다. JSON 백업에는 로그인 비밀키나 회원 코드 해시가 들어 있지 않습니다. 복원용 UI/자동 데이터 이전은 제공하지 않습니다. 전체 DB 이전이 필요한 경우 Cloudflare D1 export/import 절차와 데이터 보안 정책에 따르세요.

## 배포 후 필수 검증

- PC 관리자와 스마트폰 회원을 각자 로그인하여 동일 경기 데이터 확인.
- 두 회원이 상대방의 출석·납부 정보를 보지 못하는지 확인.
- GPS 권한 허용/거부, 구장 안팎, 정확도 저하, 코드 출석 및 중복 출석 확인.
- 10·20·30·40·50·60분 요금 경계, 승인 불참 및 무단 불참, 납부 수정 확인.
- 브라우저 새로고침 후 다시 로그인하여 데이터가 유지되는지 확인.
- 실제 클럽 운영 전 관리자 비밀키 보호, 개인정보 보관·삭제 절차, 접근 제한 및 요청량 제한을 검토하세요.

## 구성 및 검증 범위

- `public/`: 웹 화면, 스타일 및 브라우저 로직
- `src/worker.mjs`: 인증 및 공유 서버 API
- `src/fees.mjs`: 누진 요금·거리 계산
- `migrations/0001_initial.sql`: 초기 D1 스키마
- `wrangler.jsonc`: 배포 설정 (DB ID는 자리표시자)
- `.dev.vars.example`: 로컬 비밀키 설정 예시
- `test/`: Node 테스트 및 SQLite 기반 D1 어댑터 통합 테스트
- `TEST_RESULTS.txt`: 이 패키지의 테스트 출력

총 23개 Node 테스트 통과. 실제 Cloudflare 원격 D1 배포, 브라우저 전체 동작, 현장 GPS 및 실제 스마트폰 검증은 하지 않았습니다. Node SQLite 테스트는 실제 Cloudflare 런타임을 대체하지 않습니다. GPS는 전경 웹페이지에서만 안정적으로 지원됩니다. 앱 종료·잠금 상태의 백그라운드 GPS를 보장하지 않으며 iOS/Android 네이티브 앱 소스, 서명 및 앱스토어 배포는 이 ZIP에 포함되지 않습니다. GPS 위치 위조나 현장 코드 공유는 완전히 방지할 수 없습니다. 위치 좌표는 출석 판정에만 사용하고 이동 경로는 저장하지 않습니다. 로그인 코드는 메모리에만 유지되어 새로고침하면 다시 로그인해야 합니다. 미도착 금액은 실제 서버 시각에 기반한 예상값입니다. 화면 합계·CSV는 최근 200개 경기 기준입니다. 공개 인터넷에 운영하기 전에 필요에 따라 Cloudflare 요청량 제한 및 추가 보안 검토를 적용하세요.

공식 문서: https://developers.cloudflare.com/workers/ , https://developers.cloudflare.com/d1/ , https://developers.cloudflare.com/workers/configuration/secrets/
