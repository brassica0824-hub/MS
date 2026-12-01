# 사주온

사주 원국, 10회 대운, 사주 풀이, 토정비결, 일일 운세를 브라우저에서 계산하는 개인 만세력입니다.

## 실행

- `npm ci`로 의존성을 설치합니다.
- `npm run dev`로 개발 서버를 실행합니다.
- `npm test`로 달력 계산과 운세 알림 파일을 검증합니다.
- `npm run build`로 오프라인에서 열 수 있는 단일 파일 `dist/index.html`을 생성합니다.

개인 프로필을 기본값으로 쓰려면 Git에서 제외되는 `.env.local`의 `VITE_LOCAL_PROFILE`에 출생 정보 JSON을 설정합니다. 키는 `year`, `month`, `day`, `hour`, `minute`, `calendar`(`solar` 또는 `lunar`), `gender`(`male` 또는 `female`), 선택 사항 `leap`입니다. 기본 프로필은 빌드 결과물에 포함되므로 개인용 HTML은 공유하기 전에 프로필 설정을 제거하고 다시 빌드하세요.

일일 운세의 **운세 알림 캘린더 받기** 버튼으로 오늘 이후 365일치 운세가 담긴 ICS 파일을 생성할 수 있습니다. 일정은 한국 시간 오전 9시이며, 실제 알림은 가져온 캘린더 앱의 알림 설정을 따릅니다.

## 계산 기준 및 출처

- 사주 원국과 대운은 [manseryeok](https://github.com/yhj1024/manseryeok)의 입춘·절입 데이터와 대운 계산을 사용합니다. 출생 시각은 KST, 일주 경계는 자정입니다.
- 오행 분포는 원국에 표시되는 천간과 지지 기준입니다. 일일 운세는 출생 일간과 조회일 천간·지지의 오행 관계를 바탕으로 작성한 짧은 참고 풀이입니다.
- 토정비결은 [mcp-tojeong](https://github.com/molpass/mcp-tojeong/tree/d252dbfe9ad68a91665490f9800cefa86f90f07d)의 작괘 계산과 144괘 자료를 사용합니다. 해당 MIT 고지는 `src/vendor/LICENSE-mcp-tojeong`에 있습니다.
