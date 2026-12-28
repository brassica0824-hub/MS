# 옥황상제와 염라대왕

`brassica0824-hub/MS` 저장소의 `MS/heaven-and-underworld` 폴더를 이 앱의 기준 작업본으로 관리합니다. 상담 화면과 기능은 여기에서 수정하고, 검증한 변경사항을 Firebase 공개본에 반영합니다.

첫 장에는 연·월·일·시주를 한자와 한글로 함께 보여줍니다. 각 장의 명식 근거와 십성은 사주 계산 결과에서 정합니다. 십성은 확정된 천간과 지지의 본기를 기준으로 읽습니다. 출생 시각을 모르면 시주는 미상으로 표시합니다.

운세 풀이는 염라대왕이 짧고 직설적으로 진행합니다. 질문을 보내면 옥황상제가 따뜻하게 답하고, 같은 장의 풀이로 돌아갈 수 있습니다.

## 로컬 실행

Node.js 24 이상이 필요합니다. 저장소 루트에서 실행합니다.

```bash
cd MS/heaven-and-underworld
npm ci
npm test
npm run build
npm start
```

서버를 켠 뒤 `http://127.0.0.1:3010/`에서 확인할 수 있습니다.

## 공개본

`npm run build:firebase`로 정적 Hosting 빌드를 생성합니다. 공개본은 브라우저에서 사주를 계산하고 풀이를 보여줍니다. Gemini는 별도의 서버 실행 환경에서 연동합니다.

[옥황상제와 염라대왕 공개본](https://heaven-and-underworld.web.app/)
