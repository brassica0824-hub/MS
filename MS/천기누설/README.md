# 옥황상제와 염라대왕의 천기누설

사주 원국, 10회 대운, 사주 풀이, 토정비결, 일일 운세를 브라우저에서 계산하는 개인 만세력입니다.

## 실행

저장소 루트에서 `cd "MS/천기누설"`로 이동한 뒤 아래 명령을 실행합니다.

- `npm ci`로 의존성을 설치합니다.
- `npm run dev`로 개발 서버를 실행합니다.
- `npm test`로 달력 계산과 운세 알림 파일을 검증합니다.
- `npm run build`로 브라우저에서 파일로 열 수 있는 단일 HTML `dist/index.html`을 생성합니다.
- `npm run build:app`으로 설치형 웹앱을 `dist-app/`에 생성하고, `npm run preview:app`으로 로컬에서 확인합니다.

## UI/UX 스킬

Codex는 [저장소 작업 지침](../../AGENTS.md)에 따라 화면 설계, UI 구현, UX·접근성 검토에 `ui-ux-pro-max`를 자동으로 적용합니다. 스킬은 저장소의 `.agents/skills/ui-ux-pro-max/`에 있으며, Python 3 표준 라이브러리로 로컬 디자인 자료를 검색합니다.

공식 [UI/UX Pro Max v2.15.0](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/v2.15.0)의 Codex 설치 파일을 사용합니다. MIT 라이선스는 스킬 폴더에 있습니다.

## 설치형 앱

`dist-app/`의 파일을 같은 폴더 구조로 HTTPS 정적 호스팅에 올리면 설치할 수 있습니다. Android Chrome의 앱 설치 메뉴 또는 iPhone Safari의 공유 메뉴에서 홈 화면에 추가하세요. 설치형 앱은 예시 사주로 시작하며, 오른쪽 상단의 프로필 메뉴에서 본인 출생 정보를 저장할 수 있습니다. 초기 접속에서 오프라인 준비가 완료되면 네트워크 없이 계산할 수 있습니다.

개인 프로필을 기본값으로 쓰려면 Git에서 제외되는 `.env.local`의 `VITE_LOCAL_PROFILE`에 출생 정보 JSON을 설정합니다. 키는 `year`, `month`, `day`, `hour`, `minute`, `calendar`(`solar` 또는 `lunar`), `gender`(`male` 또는 `female`), 선택 사항 `leap`입니다. 이 설정은 개인용 단일 HTML에 포함됩니다. 설치형 웹앱 빌드는 예시 사주를 사용합니다.

**인물 추가**에서 이름 또는 별명과 출생 정보를 저장하세요. 사주 프로필 목록에서 다른 인물로 전환할 수 있으며, 선택한 인물의 정보는 수정하거나 삭제할 수 있습니다. 추가한 인물은 현재 브라우저에 저장됩니다.

일일 운세는 총운과 재물운, 직업운, 이직운, 애정운, 대인관계운, 건강·생활운을 보여줍니다. **운세 알림 캘린더 받기** 버튼으로 오늘 이후 365일치 풀이가 담긴 ICS 파일을 생성할 수 있습니다. 일정은 한국 시간 오전 9시이며, 실제 알림은 가져온 캘린더 앱의 알림 설정을 따릅니다.

## 계산 기준 및 출처

- 사주 원국과 대운은 [manseryeok](https://github.com/yhj1024/manseryeok)의 입춘·절입 데이터와 대운 계산을 사용합니다. 출생 시각은 KST, 일주 경계는 자정입니다.
- 오행 분포는 원국에 표시되는 천간과 지지 기준입니다. 일일 운세는 출생 일간과 조회일 천간·지지의 오행 관계를 바탕으로 작성한 짧은 참고 풀이입니다.
- 토정비결은 [mcp-tojeong](https://github.com/molpass/mcp-tojeong/tree/d252dbfe9ad68a91665490f9800cefa86f90f07d)의 작괘 계산과 144괘 자료를 사용합니다. 해당 MIT 고지는 `src/vendor/LICENSE-mcp-tojeong`에 있습니다.
