import {
  annualFortune, dailyFortune, koreanDate, parseDate, readingFor, shiftDate, todayInSeoul,
} from './calendar.js';
import { contextForVerse, readingForCycle, readingsForDay, themesForVerse } from './fortune-readings.js';

const topics = [
  ['job-change', /이직|전직|퇴사|이력서|채용|면접/],
  ['wealth', /재물|금전|돈|수입|지출|재테크|투자/],
  ['work', /직업|직장|일운|업무|학업|커리어/],
  ['love', /애정|연애|사랑|썸|짝사랑|부부/],
  ['relationships', /대인|인간관계|친구|동료|인연|관계/],
  ['wellness', /건강|생활|휴식|수면|피곤/],
  ['saju', /사주|만세력|오행|일간|일주/],
  ['luck', /대운|10년/],
  ['annual', /토정비결|올해|연간|월별/],
  ['calendar', /캘린더|알림|홈 화면|설치/],
  ['summary', /총운|전체 운세|오늘 운세|내일 운세|모레 운세|어제 운세/],
];

const relativeDays = { 어제: -1, 오늘: 0, 내일: 1, 모레: 2 };
const asDate = (date) => koreanDate(parseDate(date));

export function answerFortuneQuestion(question, context, previous, today = todayInSeoul()) {
  const { chart, date: selectedDate, year } = context;
  const requestedDay = question.match(/어제|오늘|내일|모레/)?.[0];
  const selection = topics.filter(([, pattern]) => pattern.test(question));
  const followUp = selection.length === 0 &&
    (Boolean(requestedDay) || /더|자세|구체|요약|다시|어떻게|뭘|그러면/.test(question));
  const requestedTopics = followUp ? previous?.topics ?? [] : selection;
  const date = requestedDay ? shiftDate(today, relativeDays[requestedDay])
    : followUp ? previous?.date ?? selectedDate : selectedDate;
  if (!requestedTopics.length) return null;

  const fortune = dailyFortune(chart, date);
  const dayReadings = readingsForDay(fortune);
  const replies = requestedTopics.map(([key]) => {
    const category = dayReadings.find((item) => item.key === key);
    if (category) {
      const details = followUp ? `\n\n${category.basis}\n${category.context}\n${category.caution}\n\n${category.action}` : '';
      return `${category.label} · ${asDate(date)}\n${category.description}${details}`;
    }
    if (key === 'saju') {
      const reading = readingFor(chart);
      return `${reading.title}\n${reading.description}\n\n${followUp ? reading.work : reading.balance}`;
    }
    if (key === 'luck') {
      const cycle = chart.cycles.find((item) => item.start <= date && date < item.end);
      if (cycle) {
        const reading = readingForCycle(chart, cycle);
        const details = followUp ? reading.sections.map(([label, text]) => `\n${label} · ${text}`).join('') : '';
        return `${asDate(date)} 기준 ${cycle.korean} 대운\n${cycle.start}부터 ${shiftDate(cycle.end, -1)}까지 이어지는 흐름이니라.\n\n${reading.direction}${details}`;
      }
      return date < chart.cycles[0].start
        ? `첫 대운은 ${chart.cycles[0].start}에 시작하느니라. 전체 풀이를 보려거든 대운 메뉴를 열어라.`
        : '그날은 계산된 10회 대운의 범위를 지났느니라. 앞선 구간의 풀이를 보려거든 대운 메뉴를 열어라.';
    }
    if (key === 'annual') {
      const annual = annualFortune(chart.lunar, year);
      const month = question.match(/(?:^|\D)(1[0-2]|[1-9])\s*월/)?.[1];
      const verse = month ? annual.months[month] : annual.chongun;
      const title = month ? `음력 ${month}월` : `${annual.code}괘`;
      const explanation = themesForVerse(verse).map(({ label, meaning, advice }) => `${label}\n${meaning}\n${advice}`);
      return [`${year}년 토정비결 · ${title}`, contextForVerse(annual.code, verse, month), ...explanation].filter(Boolean).join('\n\n');
    }
    if (key === 'calendar') {
      return '운세 자세히 보기에서 ‘캘린더 받기’를 눌러 파일을 받은 뒤 쓰고 있는 캘린더에 가져오너라. 한국 시간 오전 9시에 운세가 들어가느니라.';
    }
    return `총운 · ${asDate(date)}\n${fortune.title}\n${fortune.summary}`;
  });
  return { text: replies.join('\n\n'), topics: requestedTopics, date };
}

const koreanModel = {
  expectedInputs: [{ type: 'text', languages: ['ko'] }],
  expectedOutputs: [{ type: 'text', languages: ['ko'] }],
};

function modelContext({ chart, date, year }) {
  const fortune = dailyFortune(chart, date);
  const reading = readingFor(chart);
  const categories = fortune.categories.map(({ label, description }) => `${label} · ${description}`).join('\n');
  return [
    '당신은 천기누설 앱의 옥황상제입니다. 앱에서 확인된 자료를 바탕으로 짧고 따뜻하게 답하세요. 한국어로 “살펴보아라”, “그리 하는 것이 좋겠구나”, “~이니라” 같은 어미를 자연스럽게 쓰세요.',
    '사주와 운세는 전통 해석에 따른 참고용입니다. 사건, 수익, 취업, 건강 결과를 단정하지 말고 실제 결정을 대신하지 마세요.',
    '확인되지 않은 사주 계산, 조회일, 통계나 개인 정보를 지어내지 마세요. 자료가 부족하면 알려 주세요.',
    `조회일 ${date}, 토정비결 선택 연도 ${year}.`,
    `${fortune.title}. ${fortune.summary}`,
    fortune.basis,
    categories,
    `${reading.title}. ${reading.balance}`,
  ].join('\n');
}

export function mountFortuneChat(getContext) {
  const launcher = document.querySelector('#open-fortune-chat');
  const dialog = document.querySelector('#fortune-chat');
  const form = dialog.querySelector('form');
  const input = form.elements.question;
  const send = form.querySelector('button[type=submit]');
  const log = dialog.querySelector('#chat-log');
  const mode = dialog.querySelector('#chat-mode');
  const selected = dialog.querySelector('#chat-context');
  const status = dialog.querySelector('#chat-status');
  const enable = dialog.querySelector('#chat-enable-model');
  const chips = [...dialog.querySelectorAll('[data-chat-question]')];
  const model = globalThis.LanguageModel;
  let context;
  let previous;
  let session;
  let operation;
  let checked = false;

  function addMessage(author, text) {
    const message = document.createElement('div');
    message.className = author === '나' ? 'chat-message chat-message-user' : 'chat-message';
    const name = document.createElement('span');
    name.textContent = author;
    const body = document.createElement('p');
    body.textContent = text;
    message.append(name, body);
    log.append(message);
    log.scrollTop = log.scrollHeight;
  }

  function updateControls() {
    const busy = Boolean(operation);
    const isAI = Boolean(session);
    input.readOnly = busy;
    send.disabled = busy;
    for (const chip of chips) chip.disabled = busy;
    enable.disabled = busy || isAI;
    mode.textContent = isAI ? '기기 AI' : '운세 안내';
    enable.textContent = isAI ? '기기 AI 사용 중' : '기기 AI 켜기';
  }

  function reset() {
    operation?.abort();
    operation = undefined;
    session?.destroy();
    session = undefined;
    previous = undefined;
    input.value = '';
    status.textContent = '';
    log.replaceChildren();
    addMessage('옥황상제', '무엇이 궁금하냐? 운세를 고르거나 묻고 싶은 일을 적어라.');
    updateControls();
  }

  function begin(text) {
    const controller = new AbortController();
    operation = controller;
    status.textContent = text;
    updateControls();
    return controller;
  }

  function finish(controller) {
    if (operation !== controller) return;
    operation = undefined;
    updateControls();
  }

  launcher.addEventListener('click', async () => {
    const next = getContext();
    if (context?.chart !== next.chart || context.date !== next.date || context.year !== next.year) reset();
    context = next;
    selected.textContent = `${context.profileName} · ${asDate(context.date)} 운세`;
    dialog.showModal();
    launcher.setAttribute('aria-expanded', 'true');
    if (!checked && model?.availability) {
      checked = true;
      try {
        const available = await model.availability(koreanModel);
        enable.hidden = !['available', 'downloadable', 'downloading'].includes(available);
      } catch {
        enable.hidden = true;
      }
    }
  });

  dialog.querySelector('#close-fortune-chat').addEventListener('click', () => dialog.close());
  dialog.querySelector('#chat-reset').addEventListener('click', reset);
  dialog.addEventListener('close', () => {
    operation?.abort();
    operation = undefined;
    status.textContent = '';
    updateControls();
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  });

  enable.addEventListener('click', async () => {
    if (operation || session) return;
    const controller = begin('기기 AI를 준비하는 중…');
    try {
      const loaded = await model.create({
        ...koreanModel,
        initialPrompts: [{ role: 'system', content: modelContext(context) }],
        signal: controller.signal,
      });
      if (controller.signal.aborted) {
        loaded.destroy();
      } else {
        session = loaded;
        status.textContent = '이제 자유롭게 질문할 수 있어요. 대화는 기기에서 처리됩니다.';
      }
    } catch {
      if (!controller.signal.aborted) status.textContent = '기기 AI를 준비하지 못했습니다. 운세 안내를 사용할 수 있어요.';
    } finally {
      finish(controller);
    }
  });

  async function ask(question) {
    if (!question || operation) return;
    addMessage('나', question);
    input.value = '';
    const answer = answerFortuneQuestion(question, context, previous);
    if (answer) previous = answer;
    const fallback = answer?.text ?? '총운, 재물운, 직업운, 이직운, 애정운, 대운과 토정비결 가운데 궁금한 것을 물어라. 자유롭게 묻고 싶거든 기기 AI를 켜거나 아래 ChatGPT를 열어라.';
    if (!session) {
      addMessage('옥황상제', fallback);
      return;
    }
    const controller = begin('기기 AI가 답변을 만드는 중…');
    try {
      const prompt = answer ? `${question}\n\n앱에서 확인한 자료:\n${answer.text}` : question;
      const result = await session.prompt(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const text = typeof result === 'string' ? result.trim() : '';
      addMessage('옥황상제', text || fallback);
      status.textContent = '';
    } catch {
      if (controller.signal.aborted) return;
      session.destroy();
      session = undefined;
      status.textContent = '기기 AI 응답을 받지 못해 운세 안내를 표시했습니다.';
      addMessage('옥황상제', fallback);
    } finally {
      finish(controller);
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void ask(input.value.trim());
  });
  for (const chip of chips) chip.addEventListener('click', () => void ask(chip.dataset.chatQuestion));
}
