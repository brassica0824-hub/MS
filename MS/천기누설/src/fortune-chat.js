import {
  annualFortune, dailyFortune, koreanDate, parseDate, readingFor, shiftDate, todayInSeoul,
} from './calendar.js';

const topics = [
  ['job-change', /이직|전직|퇴사|이력서|채용|면접/, '지원하고 싶은 곳의 조건을 적고, 꼭 확인할 질문을 하나 골라 보세요.'],
  ['wealth', /재물|금전|돈|수입|지출|재테크|투자/, '예정된 지출 하나를 골라 금액과 결제일을 함께 정리해 보세요.'],
  ['work', /직업|직장|일운|업무|학업|커리어/, '지금 맡은 일 중 먼저 끝낼 한 가지와 완료 기준을 적어 보세요.'],
  ['love', /애정|연애|사랑|썸|짝사랑|부부/, '상대에게 전하고 싶은 마음을 구체적인 일 한 가지와 함께 말해 보세요.'],
  ['relationships', /대인|인간관계|친구|동료|인연|관계/, '한 사람을 떠올리고, 먼저 듣고 싶은 이야기를 질문으로 만들어 보세요.'],
  ['wellness', /건강|생활|휴식|수면|피곤/, '일정에서 잠깐 쉬거나 가볍게 움직일 시간을 골라 보세요.'],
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
  const replies = requestedTopics.map(([key, , practice]) => {
    const category = fortune.categories.find((item) => item.key === key);
    if (category) {
      return `${category.label} · ${asDate(date)}\n${category.description}${followUp ? `\n\n${practice}` : ''}`;
    }
    if (key === 'saju') {
      const reading = readingFor(chart);
      return `${reading.title}\n${reading.description}\n\n${followUp ? reading.work : reading.balance}`;
    }
    if (key === 'luck') {
      const cycle = chart.cycles.find((item) => item.start <= date && date < item.end);
      if (cycle) return `${asDate(date)} 기준 ${cycle.korean} 대운\n${cycle.start}부터 ${shiftDate(cycle.end, -1)}까지 이어지는 10년 주기입니다.`;
      return `대운은 ${chart.cycles[0].start}에 시작합니다. 대운 탭에서 시작 나이와 전체 10년 주기를 볼 수 있어요.`;
    }
    if (key === 'annual') {
      const annual = annualFortune(chart.lunar, year);
      const month = question.match(/(?:^|\D)(1[0-2]|[1-9])\s*월/)?.[1];
      return month ? `${year}년 토정비결 · 음력 ${month}월\n${annual.months[month]}`
        : `${year}년 토정비결 · ${annual.code}괘\n${annual.chongun}`;
    }
    if (key === 'calendar') {
      return '운세 화면의 ‘캘린더 받기’를 눌러 파일을 내려받은 다음, 사용 중인 캘린더 앱으로 가져오세요. 일정은 한국 시간 오전 9시로 들어갑니다.';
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
    '당신은 천기누설 앱의 한국어 운세 도우미입니다. 앱에서 확인된 자료를 바탕으로 쉽고 짧게 답하세요.',
    '사주와 운세는 전통 해석에 따른 참고용입니다. 사건, 수익, 취업, 건강 결과를 단정하지 말고 실제 결정을 대신하지 마세요.',
    '확인되지 않은 사주 계산, 조회일, 통계나 개인 정보를 지어내지 마세요. 자료가 부족하면 알려 주세요.',
    `조회일 ${date}, 토정비결 선택 연도 ${year}.`,
    `${fortune.title}. ${fortune.summary}`,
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
    addMessage('운세 안내', '무엇이 궁금하세요? 운세 항목을 고르거나 질문을 적어 보세요.');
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
    const fallback = answer?.text ?? '총운, 재물운, 직업운, 이직운, 애정운, 대운, 토정비결을 물어볼 수 있어요. 자유 질문은 지원되는 기기 AI나 아래 ChatGPT에서 이어서 할 수 있습니다.';
    if (!session) {
      addMessage('운세 안내', fallback);
      return;
    }
    const controller = begin('기기 AI가 답변을 만드는 중…');
    try {
      const prompt = answer ? `${question}\n\n앱에서 확인한 자료:\n${answer.text}` : question;
      const result = await session.prompt(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const text = typeof result === 'string' ? result.trim() : '';
      addMessage(text ? '기기 AI' : '운세 안내', text || fallback);
      status.textContent = '';
    } catch {
      if (controller.signal.aborted) return;
      session.destroy();
      session = undefined;
      status.textContent = '기기 AI 응답을 받지 못해 운세 안내를 표시했습니다.';
      addMessage('운세 안내', fallback);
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
