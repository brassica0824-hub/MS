import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/noto-serif-kr/500.css';
import { characters, serviceName, topicGroups, topics, welcomeQuestions, zones } from '../shared/catalog.mjs';
import { formatBirthEntry, intakeBirth, readBirthEntry, readConcern, readConsultationEntry } from './intake.mjs';
import { useStageCaptions } from './captions.mjs';
import { ReadingLibrary } from './reading-library.jsx';
import './styles.css';

const activeKey = 'heaven-underworld.active.v1';
const isFirebaseBuild = import.meta.env.MODE === 'firebase';
const monthNames = Array.from({ length: 12 }, (_, index) => index + 1);
const quickTopics = ['life', 'wealth', 'work', 'love', 'people', 'health', 'study', 'movement']
  .map(id => [topics[id].label, id]);
async function request(path, options) {
  if (isFirebaseBuild) {
    const { hostingRequest } = await import('./firebase-demo.mjs');
    return hostingRequest(path, options);
  }
  const res = await fetch(path, {
    method: options?.method || (options ? 'POST' : 'GET'),
    ...(options?.data ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(options.data) } : {}),
    signal: AbortSignal.timeout(25000)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || '연결을 확인한 뒤 다시 시도해 주세요.'), data, { status: res.status });
  return data;
}

function activeId() {
  try { return sessionStorage.getItem(activeKey); } catch { return null; }
}

function setActive(id) {
  try {
    if (id) sessionStorage.setItem(activeKey, id);
    else sessionStorage.removeItem(activeKey);
  } catch {
    // The live session remains usable in the current screen.
  }
}

function Portrait({ person, emotion = 'neutral', pose = 'portrait', className = '' }) {
  return <div aria-hidden="true" className={`portrait ${person} pose-${pose} face-${emotion} ${className}`} />;
}

function Arrow({ direction = 'right' }) {
  return <span aria-hidden="true" className="arrow">{direction === 'left' ? '←' : '→'}</span>;
}

function motionBehavior() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
}

function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props}>{children}</button>;
}

function Header({ onHome }) {
  return <header className="site-header">
    <div className="header-inner shell">
      <a href="#home" className="brand" aria-label={serviceName + ' 홈'} onClick={event => { event.preventDefault(); onHome(); }}>
        <span className="brand-mark" aria-hidden="true">☾<i>✦</i></span>
        <span>{serviceName}</span>
      </a>
    </div>
  </header>;
}

function Footer({ onGuide }) {
  return <footer className="site-footer shell">
    <button type="button" className="text-link" onClick={onGuide}>서비스 이용 안내</button>
  </footer>;
}

function Home({ session, config, busy, error, canRetry, create, send, act, retryAction, finish }) {
  const [scene, setScene] = useState('welcome');
  const [host, setHost] = useState('underworld');
  const [initialTopic, setInitialTopic] = useState(null);
  const [round, setRound] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const stage = useRef(null);
  const chart = useRef(null);
  const result = useRef(null);
  const captions = useStageCaptions();

  function start(person, topic = null) {
    setHost(person);
    setInitialTopic(topic);
    setRound(old => old + 1);
    setScene('intake');
    captions.clear();
  }

  function open(dialog) {
    captions.settle();
    dialog.current?.showModal();
  }

  useEffect(() => {
    if (!showResult || !session?.result) return;
    result.current?.showModal();
    setShowResult(false);
  }, [showResult, session?.result]);

  const active = scene !== 'welcome';
  useEffect(() => {
    if (active) stage.current?.scrollIntoView({ block: 'start', behavior: motionBehavior() });
  }, [scene, round, active]);

  async function openResult() {
    if (session.result) open(result);
    else if (await finish()) setShowResult(true);
  }
  return <>
    <ReadingLibrary hidden={active} onStart={start} busy={busy} session={session} error={error}
      onResume={() => { setHost(session.show?.host || 'jade'); setScene('reading'); }} />
    {active && <section className="hero hero-live" ref={stage} data-phase={scene} data-host={host} data-speaking={captions.speaking || undefined}
      data-tone={captions.line?.speaker || host}>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-plane">
          <img src="/characters/hero.webp" alt="" width="1536" height="1024" fetchPriority="high" />
          <span className="stage-mouth mouth-jade" />
          <span className="stage-mouth mouth-underworld" />
        </div>
      </div>
      <div className="hero-scrim" aria-hidden="true" />
      <div className="hero-copy">
        <h1 className="sr-only">하늘과 지하에서 읽어주는 나의 운명</h1>
        <section className="caption-scene" aria-label="자막 사주 상담">
          <div className="caption-scene-bar">
            <span>{characters[host].name} 편</span>
            {captions.hasNext && <button type="button" className="scene-link" onClick={captions.advance}>다음 대사</button>}
            <button type="button" className="scene-link" disabled={busy} onClick={() => { captions.clear(); setScene('welcome'); }}>첫 화면</button>
          </div>
          <ol className="consultation-steps" aria-label="상담 단계">
            <li>주제 선택</li>
            <li aria-current={scene === 'intake' ? 'step' : undefined}>출생 정보</li>
            <li aria-current={scene === 'reading' ? 'step' : undefined}>사주 풀이</li>
          </ol>
          {scene === 'intake' && <Intake key={round} speaker={host} initialTopic={initialTopic} config={config} captions={captions}
            create={async data => {
              const failure = await create(data);
              if (!failure) { captions.clear(); setScene('reading'); }
              return failure;
            }} busy={busy} />}
          {scene === 'reading' && session && (session.show
            ? <ShowReading session={session} captions={captions} busy={busy} error={error} canRetry={canRetry}
              act={act} retryAction={retryAction} openChart={() => open(chart)} showResult={openResult} />
            : <Reading session={session} captions={captions} busy={busy} error={error} send={send}
              openChart={() => open(chart)} showResult={openResult} />)}
        </section>
      </div>
    </section>}
    {session && <dialog ref={chart} className="scene-dialog" aria-labelledby="scene-chart-title">
      <div className="guide-panel">
        <div className="dialog-header"><h2 id="scene-chart-title">나의 사주를 펼쳐 보면</h2><form method="dialog"><button className="text-link">닫기</button></form></div>
        <div className="chart-stack"><ChartCard chart={session.chart} heading="나의 만세력" />
          {session.partner && <ChartCard chart={session.partner} heading="상대의 만세력" />}
          {session.reference && <p className="helper">기준 시점 {session.reference.label} · {session.reference.pillar}</p>}
        </div>
      </div>
    </dialog>}
    {session?.result && <dialog ref={result} className="scene-dialog result-book" aria-label="상담 결과">
      <Result key={session.show?.run || session.id} session={session}
        onRestart={() => { result.current?.close(); start(host, session.topic); }} />
    </dialog>}
  </>;
}

function ChartCard({ chart, heading }) {
  const dayElement = chart.elements.find(element => element.id === chart.dayMaster.element);
  return <section className="chart-card card">
    <div className="chart-head">
      <h2>{heading}</h2>
      <span>{[chart.solarDate, chart.zone].filter(Boolean).join(' · ')}</span>
    </div>
    <div className="pillars">{chart.pillars.map(pillar => <div key={pillar.id} className={`pillar ${pillar.id === 'day' ? 'pillar-day' : ''}`}>
      <span>{pillar.name}</span>
      {pillar.hanja ? <>
        <div className={'glyph ' + pillar.stem.element}>{pillar.stem.hanja}</div>
        <div className={'glyph ' + pillar.branch.element}>{pillar.branch.hanja}</div>
        <strong>{pillar.reading}</strong>
      </> : <p className="pillar-missing">{pillar.reason}</p>}
    </div>)}</div>
    <div className="master"><b>나를 뜻하는 일간</b> <strong>{chart.dayMaster.reading}({chart.dayMaster.hanja})</strong>
      <span>{chart.dayMaster.polarity}의 {dayElement?.symbol}</span></div>
    <div className="elements-heading"><h3>오행</h3><p>겉글자 개수</p></div>
    <ul className="element-grid">{chart.elements.map(element =>
      <li key={element.id} className={element.id}><span>{element.symbol} <small>{element.name}</small></span><strong>{element.count}</strong></li>
    )}</ul>
    {chart.limitations.length > 0 && <ul className="notes">{chart.limitations.map(line => <li key={line}>{line}</li>)}</ul>}
  </section>;
}

function CaptionInput({ onAnswer, placeholder, busy, inputRef, submittedQuestion }) {
  const [text, setText] = useState('');

  useEffect(() => {
    if (submittedQuestion) setText(value => value.trim() === submittedQuestion.answer ? '' : value);
  }, [submittedQuestion]);

  async function answer(event) {
    event.preventDefault();
    if (!busy && text.trim() && await onAnswer(text.trim())) setText('');
  }

  return <form className="caption-input" onSubmit={answer}>
    <label className="sr-only" htmlFor="caption-answer">궁금한 점</label>
    <input id="caption-answer" ref={inputRef} value={text} autoComplete="off" maxLength={480} placeholder={placeholder}
      onChange={event => setText(event.target.value)} />
    <Button type="submit" variant="gold" disabled={busy || !text.trim()}>질문 보내기</Button>
  </form>;
}

function CaptionChoices({ choices, onChoose, busy, selected }) {
  return <div className="caption-choices" aria-label="선택형 답변">{choices.map(([label, value]) =>
    <button type="button" key={label} disabled={busy} aria-pressed={selected === undefined ? undefined : selected === label} onClick={() => onChoose(value, label)}>{label}</button>)}</div>;
}

function calendarChoicesName({ calendar, leap }) {
  return calendar === 'solar' ? '양력' : leap ? '음력 윤달' : '음력';
}

function SceneDialogue({ captions, lines, reply, asking = false }) {
  const visible = lines || captions.visible;
  return <div className="caption-dialogue">
    {reply && <p className="caption-reply"><strong>{asking ? '내 질문' : '내 답변'}</strong>{reply}</p>}
    <div className="caption-lines" aria-live="polite" aria-atomic={asking}>
      {visible.map((line, index) => <div key={index} className="caption-line" data-person={line.speaker}
        data-current={captions.speaking === line.speaker && captions.line?.text === (line.message || line.text)}>
        <Portrait person={line.speaker} emotion={line.emotion} className="caption-portrait" />
        <div><strong>{characters[line.speaker].name}</strong><p>{line.message || line.text}</p></div>
      </div>)}
    </div>
  </div>;
}

const birthDefaults = { text: '', calendar: 'solar', leap: false, zone: 'Asia/Seoul', ambiguity: '' };

function BirthFields({ value, onChange, busy, failure, partner = false, parsed }) {
  const date = partner ? readBirthEntry(value.text) : parsed?.birth;
  const options = useRef(null);
  const inputId = useId();
  const zoneLabel = zones.find(([id]) => id === value.zone)?.[1];
  const ambiguous = failure?.code === 'AMBIGUOUS_TIME';

  useEffect(() => {
    if (failure?.field?.endsWith('zone')) options.current.open = true;
  }, [failure]);

  function change(fields) {
    onChange({ ...value, ambiguity: '', ...fields });
  }

  function edit(text) {
    const entry = partner ? readBirthEntry(text) : readConsultationEntry(text)?.birth;
    change({ text, ...entry?.calendar });
  }

  function normalize() {
    if (!date || parsed?.concern) return;
    const text = formatBirthEntry(date);
    if (text !== value.text) onChange({ ...value, text });
  }

  return <div className="birth-entry" role="group" aria-label={partner ? '상대 출생 정보' : '내 사연과 출생 정보'}>
    <div className="birth-label">
      <label htmlFor={inputId}>{partner ? '상대 생년월일과 태어난 시각' : '생년월일과 태어난 시각'}</label>
      <div className="caption-choices caption-calendar" role="group" aria-label={partner ? '상대 달력 종류' : '달력 종류'}>
        {[['solar', '양력'], ['lunar', '음력']].map(([calendar, label]) => <button type="button" key={calendar}
          aria-pressed={value.calendar === calendar} disabled={busy} onClick={() => change({ calendar, leap: false })}>{label}</button>)}
        {value.calendar === 'lunar' && <button type="button" aria-pressed={value.leap} disabled={busy} onClick={() => change({ leap: !value.leap })}>윤달</button>}
      </div>
    </div>
    {partner ? <input className="birth-input" id={inputId} value={value.text} placeholder="0000.00.00  00시00분" maxLength={100}
      autoComplete="off" required aria-invalid={failure?.field?.endsWith('birthDate') || undefined}
      aria-describedby={inputId + '-hint'} onBlur={normalize} onChange={event => edit(event.target.value)} /> :
      <textarea className="birth-input intake-story" id={inputId} value={value.text} placeholder="0000.00.00  00시00분"
        maxLength={580} autoComplete="off" rows={2} required aria-invalid={failure?.field?.endsWith('birthDate') || undefined}
        aria-describedby={inputId + '-hint'} onBlur={normalize} onChange={event => edit(event.target.value)} />}
    <p className="caption-note birth-hint" id={inputId + '-hint'}>
      {date ? calendarChoicesName(value) + ' ' + formatBirthEntry({ ...date, time: value.ambiguity === 'unknown' ? '' : date.time })
        + (date.time && value.ambiguity !== 'unknown' ? '' : ' · 시각 모름') : '태어난 시각을 모르면 생년월일만 적어 주세요.'}
    </p>
    <details className="caption-options birth-options" ref={options}>
      <summary>출생 지역 · {zoneLabel || value.zone || '기타 시간대'}</summary>
      <div className="birth-fields">
        <label>출생 지역과 시간대<select value={zoneLabel ? value.zone : 'custom'} disabled={busy} onChange={event => {
          change({ zone: event.target.value === 'custom' ? '' : event.target.value });
        }}>
          {zones.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          <option value="custom">기타 시간대 직접 입력</option>
        </select></label>
        {!zoneLabel && <label>시간대 이름<input value={value.zone} placeholder="시간대 이름" maxLength={80} disabled={busy}
          onChange={event => change({ zone: event.target.value })} /></label>}
      </div>
    </details>
    {ambiguous && <label className="birth-time-choice">같은 시각 중 어느 쪽이었나요?<select value={value.ambiguity} disabled={busy}
      onChange={event => change({ ambiguity: event.target.value })}>
      <option value="">선택해 주세요</option><option value="earlier">첫 번째 시각</option>
      <option value="later">두 번째 시각</option><option value="unknown">어느 쪽인지 모름</option>
    </select></label>}
    {failure && <p className="caption-error" role="alert">{failure.message}</p>}
  </div>;
}

function Intake({ speaker, initialTopic, config, captions, create, busy }) {
  const [selected, setSelected] = useState(() => initialTopic && { id: initialTopic, label: topics[initialTopic].label });
  const [birth, setBirth] = useState(birthDefaults);
  const [otherBirth, setOtherBirth] = useState(birthDefaults);
  const [partnerConsent, setPartnerConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [month, setMonth] = useState('');
  const [failure, setFailure] = useState(null);
  const present = captions.present;
  const parsed = readConsultationEntry(birth.text);
  const typed = readConcern(parsed?.concern || '');
  const topic = selected?.id || typed.id;
  const showPartner = topic === 'compatibility' && partnerConsent;
  const partnerError = failure?.field?.startsWith('partner.');
  const birthError = /(?:birthDate|birthTime|calendar|zone)$/.test(failure?.field || '');

  useEffect(() => {
    present([{ speaker, text: welcomeQuestions[speaker] }]);
  }, [speaker, present]);

  function pick(id, label) {
    setSelected(previous => previous?.label === label ? null : { id, label });
  }

  function editBirth(next, partner = false) {
    const previous = partner ? otherBirth : birth;
    (partner ? setOtherBirth : setBirth)(next);
    const changedInput = ['text', 'calendar', 'leap', 'zone'].some(field => next[field] !== previous[field]);
    if (failure && changedInput && (!birthError || Boolean(partnerError) === partner)) setFailure(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!parsed) {
      setFailure({ field: 'birthDate', message: '0000.00.00  00시00분 형식으로 적어 주세요. 태어난 시각을 모르면 생년월일만 적어도 돼요.' });
      return;
    }
    if (typed.concern.length > 480) {
      setFailure({ message: '고민은 480자 이내로 적어 주세요.' });
      return;
    }
    const own = intakeBirth(birth, parsed.birth);
    if (own.error) {
      setFailure(own.error);
      return;
    }
    const other = showPartner ? intakeBirth(otherBirth) : {};
    if (other.error) {
      setFailure({ ...other.error, field: 'partner.' + other.error.field });
      return;
    }
    captions.settle();
    const error = await create({
      topic, concern: typed.concern, speaker, month,
      consent: true, aiConsent, birth: own.birth, partner: other.birth || null
    });
    setFailure(error || null);
  }

  const commonTopics = <fieldset className="reading-topics">
    <legend>어떤 운을 볼까요?</legend>
    <CaptionChoices choices={quickTopics} selected={quickTopics.find(([, id]) => id === topic)?.[0] || ''}
      onChoose={pick} busy={busy} />
  </fieldset>;
  const moreTopics = topicGroups.map(group => ({
    ...group, extra: group.topics.filter(item => !quickTopics.some(([, id]) => id === item.id))
  })).filter(group => group.extra.length).map(group => <div className="extra-topics" key={group.id}>
    <strong>{group.label}</strong>
    <CaptionChoices choices={group.extra.map(item => [item.label, item.id])}
      selected={group.extra.find(item => item.id === topic)?.label || ''} onChoose={pick} busy={busy} />
  </div>);
  return <>
    <form className="birth-form combined-intake" aria-label="한 번에 상담하기" onSubmit={submit}>
      <div className="intake-heading"><h2>출생 정보</h2><span>{topics[topic].label}</span></div>
      <BirthFields value={birth} onChange={editBirth} busy={busy} parsed={parsed} failure={birthError && !partnerError ? failure : null} />
      {initialTopic ? <details className="caption-options">
        <summary>주제 바꾸기</summary>
        {commonTopics}
        {moreTopics}
      </details> : <>
        {commonTopics}
        <details className="caption-options">
          <summary>세부 운과 시기별 운세</summary>
          {moreTopics}
        </details>
      </>}
      {topic === 'month' && <label className="birth-month">살펴볼 달 <select value={month} disabled={busy} onChange={event => setMonth(event.target.value)}>
        <option value="">이번 달</option>{monthNames.map(value => <option key={value} value={value}>{value}월</option>)}
      </select></label>}
      {topic === 'compatibility' && <label className="check birth-check"><input type="checkbox" checked={partnerConsent} disabled={busy}
        onChange={event => setPartnerConsent(event.target.checked)} /> 동의한 상대의 출생 정보도 함께 볼게요. (선택)</label>}
      {showPartner && <BirthFields value={otherBirth} onChange={next => editBirth(next, true)} busy={busy} failure={birthError && partnerError ? failure : null} partner />}
      {config?.aiAvailable && <label className="check birth-check"><input type="checkbox" checked={aiConsent} disabled={busy}
        onChange={event => setAiConsent(event.target.checked)} /> {config.aiMode === 'free'
          ? 'Gemini가 만든 공통 장면과 대사를 함께 볼게요. (선택)'
          : 'Gemini 사주 풀이에 주제와 계산에서 얻은 일부 상징·질문 유형을 보내는 데 동의해요. (선택)'}</label>}
      {failure && !birthError && <p className="caption-error" role="alert">{failure.message}</p>}
      <div className="intake-submit">
        <Button variant="gold" type="submit" disabled={busy || !birth.text.trim() || (showPartner && !otherBirth.text.trim())}>
          {busy ? '펼치는 중…' : '사주 풀이 시작하기'} <Arrow />
        </Button>
      </div>
    </form>
    <SceneDialogue captions={captions} />
  </>;
}

function Reading({ session, captions, busy, error, send, openChart, showResult }) {
  const turn = session.turns.at(-1);
  const last = turn?.response || session.opening;
  const asking = turn?.kind === 'question';
  const present = captions.present;
  useEffect(() => {
    const lines = session.result && !asking
      ? [{ speaker: 'jade', text: '오늘 이야기에 책갈피 꽂아 뒀어요.' },
        { speaker: 'underworld', text: '그래. 내 현실 조언도 접어 넣었다. 나중에 한 줄만 기억해도 돼.' }]
      : last.replies;
    present(lines);
  }, [session.result, asking, last, present]);

  function answer(text) {
    captions.settle();
    return send(text);
  }

  return <>
    <SceneDialogue captions={captions} reply={turn?.answer} asking={asking} />
    {error && <p className="caption-error" role="alert">{error}</p>}
    <div className="caption-scene-actions">
      <Button variant="gold" disabled={busy} onClick={() => { captions.settle(); showResult(); }}>
        {busy ? '이야기를 정리하는 중…' : session.result ? '상담 결과 다시 보기' : '풀이 바로 보기'} <Arrow />
      </Button>
      <button type="button" className="scene-link" disabled={busy} onClick={openChart}>만세력 보기</button>
    </div>
    {session.canAsk && <CaptionInput onAnswer={answer} busy={busy} placeholder="궁금한 점을 물어보세요" />}
  </>;
}

function SajuReading({ episode, showScene = false }) {
  const reading = episode.reading;
  return <section className="saju-reading" aria-label="사주 풀이">
    <div>
      <h3>명식에서 확인한 근거</h3>
      {episode.fact && <p className="saju-fact">{episode.fact}</p>}
      <p>{episode.interpretation || reading?.core}</p>
    </div>
    {reading && <details className="saju-reflection">
      <summary>일상에 적용하기</summary>
      {reading.core !== episode.interpretation && <p>{reading.core}</p>}
      {showScene && <p className="show-scenario">{episode.scene}</p>}
      <p>{reading.everyday}</p>
      <p>{reading.balance}</p>
    </details>}
  </section>;
}

function NatalOverview({ chart }) {
  return <dl className="natal-overview" aria-label="사주 네 기둥">
    {chart.pillars.map(pillar => <div key={pillar.id} data-day={pillar.id === 'day'}>
      <dt>{pillar.name}</dt>
      <dd>{pillar.hanja ? <>
        <span lang="ko-Hani">{pillar.hanja}</span>
        <small>{pillar.reading}</small>
      </> : <small title={pillar.reason}>{pillar.id === 'hour' ? '미상' : '미확정'}</small>}</dd>
    </div>)}
  </dl>;
}

function ShowReading({ session, captions, busy, error, canRetry, act, retryAction, openChart, showResult }) {
  const { episodes, questions, initialError } = session.show;
  const episode = episodes.at(-1);
  const chapter = episode?.chapter;
  const question = questions.findLast(item => item.chapter === chapter?.id);
  const [view, setView] = useState(null);
  const panel = view?.chapterId === chapter?.id ? view?.panel || 'story' : 'story';
  const questionPanel = panel === 'question' && question;
  const isAnswer = Boolean(questionPanel);
  const [selecting, setSelecting] = useState(false);
  const input = useRef(null);
  const heading = useRef(null);
  const answerRegion = useRef(null);
  const lastChapter = useRef(null);
  const shownQuestion = useRef(null);
  const story = useMemo(() => episode && [...episode.replies, episode.followUpQuestion], [episode]);
  const moving = questionPanel ? question.replies : panel === 'opinions' ? episode?.opinions : story;
  const present = captions.present;

  useEffect(() => {
    if (!chapter) return;
    if (lastChapter.current && lastChapter.current !== chapter.id) {
      setSelecting(false);
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'nearest', behavior: motionBehavior() });
    }
    lastChapter.current = chapter.id;
  }, [chapter]);

  useEffect(() => {
    if (question && shownQuestion.current !== question.id) {
      shownQuestion.current = question.id;
      setView({ chapterId: question.chapter, panel: 'question' });
    }
  }, [question]);

  useEffect(() => {
    if (moving) present(moving.map(line => ({ speaker: line.speaker, text: line.message, emotion: line.emotion })), isAnswer);
  }, [moving, present, isAnswer]);

  useEffect(() => {
    if (!questionPanel) return;
    answerRegion.current?.focus({ preventScroll: true });
    answerRegion.current?.scrollIntoView({ block: 'nearest', behavior: motionBehavior() });
  }, [questionPanel]);

  function ask(answer) {
    return act('question', { answer });
  }

  function setPanel(panel) {
    setView({ chapterId: chapter?.id, panel });
  }

  const onLastChapter = chapter && chapter.number === chapter.total;
  const title = topics[session.topic].label;

  return <section className="show-stage">
    <header className="show-heading">
      <div className="show-heading-tools">
        <div className="show-progress-label" aria-label={chapter ? `전체 ${chapter.total}개 이야기 중 ${chapter.number}번째` : undefined}>
          {title}{chapter && <> <span aria-hidden="true">· {chapter.number} / {chapter.total}</span></>}
        </div>
        {episode && <button type="button" className="scene-link show-chart" onClick={openChart}>만세력 보기</button>}
      </div>
      {chapter && <div className="show-progress" aria-hidden="true">
        {Array.from({ length: chapter.total }, (_, index) => <span key={index} data-read={index < chapter.number} />)}
      </div>}
      <h2 tabIndex={-1} ref={heading}>{chapter?.title || '첫 이야기를 펼쳐요'}</h2>
      {episode?.mode === 'gemini-story' && <span className="show-progress-label">Gemini 장면과 대사</span>}
      {episode?.publicStoryUnavailable && <span className="show-progress-label">Gemini 장면을 불러오지 못해 기본 풀이로 이어가요.</span>}
    </header>
    {episode && <div className="show-panel" key={questionPanel ? question.id : chapter.id + panel}>
      {panel === 'story' && <>
        {chapter.number === 1 && <NatalOverview chart={session.chart} />}
        <SajuReading episode={episode} showScene />
      </>}
      {panel === 'opinions' && <h3 className="show-subtitle">두 사람의 의견</h3>}
      {questionPanel ? <section className="question-answer" aria-label="질문에 대한 답변" tabIndex={-1} ref={answerRegion}>
        <SceneDialogue captions={captions} lines={moving} reply={question.answer} asking />
        {question.suggestions?.length > 0 && <CaptionChoices choices={question.suggestions.map(value => [value, value])} onChoose={ask} busy={busy} />}
      </section> : <SceneDialogue captions={captions} lines={moving} />}
      {panel !== 'story' && <button type="button" className="scene-link show-back" onClick={() => setPanel('story')}>듣던 사주 풀이로 돌아가기</button>}
    </div>}
    {(error || (initialError && !episode)) && <div className="show-retry">
      <p className="caption-error" role="alert">{error || 'Gemini가 첫 이야기를 준비하지 못했어요.'}</p>
      {(canRetry || !episode) && <Button variant="glass" disabled={busy} onClick={() => canRetry ? retryAction() : act('next')}>다시 시도</Button>}
    </div>}
    {busy && <p className="show-pending" role="status">두 사람이 이야기를 준비하고 있어요…</p>}
    <div className="show-actions">
      {episode && <Button variant="gold" disabled={busy} onClick={() => onLastChapter ? showResult() : act('next')}>
        {onLastChapter ? '사주 풀이 전체 보기' : '다음 풀이'} <Arrow />
      </Button>}
      <Button variant="glass" disabled={!episode} onClick={() => input.current?.focus()}>궁금한 게 있어</Button>
      <Button variant="glass" disabled={!episode || busy} aria-pressed={panel === 'opinions'}
        onClick={() => setPanel(panel === 'opinions' ? 'story' : 'opinions')}>두 사람의 의견 듣기</Button>
      <Button variant="glass" disabled={busy} aria-expanded={selecting} aria-controls="show-topics"
        onClick={() => setSelecting(!selecting)}>다른 주제</Button>
    </div>
    {selecting && <div id="show-topics" className="show-topics">
      {topicGroups.map(group => <div key={group.id}>
        <h3>{group.label}</h3>
        <CaptionChoices choices={group.topics.filter(item => item.id !== session.topic).map(item => [item.label, item.id])}
          busy={busy} onChoose={topic => act('topic', { topic })} />
      </div>)}
    </div>}
    <CaptionInput key={chapter?.id || 'waiting'} onAnswer={ask} inputRef={input} submittedQuestion={question}
      busy={busy || !episode} placeholder={questionPanel ? '이어서 궁금한 점을 물어보세요' : '사주 풀이 중 궁금한 점을 물어보세요'} />
  </section>;
}

function Result({ session, onRestart }) {
  const [index, setIndex] = useState(0);
  const [showContents, setShowContents] = useState(false);
  const page = useRef(null);
  const chapters = session.show?.episodes ?? [];
  const sections = [
    ['cover', '첫 장'],
    ...(chapters.length ? chapters.map(episode => [episode.chapter.id, episode.chapter.title, episode])
      : [['traditional', '사주 풀이']]),
    ['jade', '옥황상제의 관점'], ['underworld', '염라대왕의 조언'], ['chart', '나의 만세력']
  ];
  const [id, title, episode] = sections[index];

  function turn(next) {
    setShowContents(false);
    setIndex(next);
  }

  useEffect(() => { page.current.scrollTop = 0; }, [index]);

  return <>
    <header className="book-header">
      <h2>{session.result.title}</h2>
      <form method="dialog"><button className="scene-link">닫기</button></form>
    </header>
    <section key={id} className={`book-page book-${episode ? 'reading' : id}`} ref={page} aria-label={title}>
      {id === 'cover' && <div className="book-cover-copy">
        <p>{session.result.mode === 'gemini' ? 'Gemini 사주 풀이' : '나의 사주 풀이'}</p>
        <h3>하늘과 지하가<br />함께 읽은 사주</h3>
        <div className="book-shortcuts">
          <Button variant="gold" onClick={() => turn(1)}>사주 풀이 펼치기 <Arrow /></Button>
          <Button variant="glass" onClick={() => turn(sections.length - 1)}>나의 만세력</Button>
        </div>
      </div>}
      {id === 'chart' && <div className="chart-stack book-chart">
        <ChartCard chart={session.chart} heading={title} />
        {session.partner && <ChartCard chart={session.partner} heading="상대의 만세력" />}
        <Button variant="glass" onClick={onRestart}>새 사주 보기</Button>
      </div>}
      {episode && <article className="book-excerpt">
        <h3>{title}</h3>
        <SajuReading episode={episode} />
      </article>}
      {!episode && Object.hasOwn(session.result, id) && <article className="book-excerpt">
        {(id === 'jade' || id === 'underworld') && <Portrait person={id} />}
        <h3>{title}</h3><p>{session.result[id]}</p>
      </article>}
    </section>
    {showContents && <nav className="book-contents" id="book-contents" aria-label="사주 풀이 목차">{sections.map(([key, label], position) =>
      <button type="button" key={key} aria-current={index === position ? 'page' : undefined} onClick={() => turn(position)}>{label}</button>)}</nav>}
    <nav className="book-nav" aria-label="사주 풀이 페이지">
      <button type="button" className="scene-link" aria-expanded={showContents} aria-controls="book-contents" onClick={() => setShowContents(!showContents)}>목차</button>
      <button type="button" className="scene-link" disabled={index === 0} aria-label="이전 장" onClick={() => turn(index - 1)}><Arrow direction="left" /></button>
      <span aria-live="polite">{index + 1} / {sections.length}</span>
      <button type="button" className="scene-link" disabled={index === sections.length - 1} aria-label="다음 장" onClick={() => turn(index + 1)}><Arrow /></button>
    </nav>
  </>;
}

function Guide({ dialogRef, aiMode }) {
  return <dialog ref={dialogRef} aria-labelledby="guide-title">
    <div className="guide-panel">
      <div className="dialog-header"><h2 id="guide-title">서비스 이용 안내</h2><form method="dialog"><button className="text-link">닫기</button></form></div>
      <dl>
        <dt>달력과 절기</dt><dd>음력과 윤달은 한국 음력 달력으로 양력에 대응해요. 연주는 입춘, 월주는 절입이 일어난 실제 시각을 기준으로 계산합니다.</dd>
        <dt>출생지 시각</dt><dd>출생 지역의 표준시간대와 서머타임 기록을 사용해요. 현지 자정에 일주가 바뀌고, 자시는 23시부터예요. 경도에 따른 진태양시 보정은 적용하지 않아요.</dd>
        <dt>출생 시각을 모를 때</dt><dd>시주를 표시하지 않아요. 같은 날의 절입 전후에 연주나 월주가 다르면 그 기둥도 비워 두어요.</dd>
        <dt>사주 풀이와 정보의 사용</dt><dd>{isFirebaseBuild
          ? '출생 정보는 브라우저에서 사주를 계산하는 데 사용해요. 새로고침하면 진행 위치만 이어지고 직접 쓴 사연과 질문은 지워져요.'
          : '출생 정보는 사주를 계산하는 데 사용해요. 진행 중인 상담은 서버 메모리에서 45분간 유지해요.'}
          {aiMode === 'free' && ' Gemini 사용에 동의하면 공통 장면을 만드는 데 필요한 공개 주제와 챕터만 보내요. 출생 정보, 명식과 질문은 앱 서버에서 처리해요.'}
          {aiMode === 'paid' && ' Gemini 사용에 동의하면 계산에서 얻은 일부 상징과 주제, 질문 유형을 보내요. 실제 출생 정보와 직접 쓴 문장은 보내지 않아요.'}
        </dd>
        <dt>사주의 쓰임</dt><dd>사주는 전통적인 상징을 통해 자신을 돌아보는 풀이예요. 일상에서 공감되는 장면은 각자의 경험에 비춰 보세요. 큰 결정은 실제 상황과 정보를 함께 고려하세요.</dd>
      </dl>
    </div>
  </dialog>;
}

function App() {
  const [homeVisit, setHomeVisit] = useState(0);
  const [session, setSession] = useState(null);
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const retry = useRef(null);
  const pendingShow = useRef(null);
  const pendingCreate = useRef(null);
  const inFlight = useRef(false);
  const guide = useRef(null);
  const main = useRef(null);

  useEffect(() => {
    request('/api/config').then(setConfig).catch(() => {});
    const id = activeId();
    if (id) request('/api/sessions/' + id).then(next => {
      if (next.synthetic) setActive(null);
      else setSession(next);
    }).catch(() => setActive(null));
  }, []);

  function goHome() {
    setError(null);
    setHomeVisit(old => old + 1);
    window.scrollTo({ top: 0, behavior: motionBehavior() });
    main.current?.focus({ preventScroll: true });
  }

  async function create(data) {
    if (inFlight.current) return new Error('앞선 요청을 처리 중이에요.');
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const serialized = JSON.stringify(data);
      if (pendingCreate.current?.serialized !== serialized) pendingCreate.current = { serialized, id: crypto.randomUUID() };
      const next = await request('/api/sessions', { data: { ...data, format: 'show', requestId: pendingCreate.current.id } });
      const previous = session?.id;
      setSession(next);
      setActive(next.id);
      retry.current = null;
      pendingShow.current = null;
      pendingCreate.current = null;
      if (previous && previous !== next.id) request('/api/sessions/' + previous, { method: 'DELETE' }).catch(() => {});
    } catch (error) {
      return error;
    }
    finally { inFlight.current = false; setBusy(false); }
  }

  async function send(answer) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    if (retry.current?.answer !== answer) retry.current = { answer, kind: 'question', id: crypto.randomUUID() };
    try {
      setSession(await request('/api/sessions/' + session.id + '/answers', { data: retry.current }));
      retry.current = null;
      return true;
    } catch (error) {
      setError(error);
      return false;
    } finally { inFlight.current = false; setBusy(false); }
  }

  async function act(action, values = {}) {
    if (inFlight.current || !session?.show) return false;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const path = '/api/sessions/' + session.id;
    const payload = { ...values, action, chapter: session.show.episodes.at(-1)?.chapter.id || null };
    const serialized = JSON.stringify(payload);
    if (pendingShow.current?.serialized !== serialized) pendingShow.current = { serialized, data: { ...payload, id: crypto.randomUUID() } };
    try {
      setSession(await request(path + '/show', { data: pendingShow.current.data }));
      pendingShow.current = null;
      return true;
    } catch (error) {
      if (error.status === 409) {
        try {
          const fresh = await request(path);
          const currentId = fresh.show?.episodes.at(-1)?.chapter.id || null;
          if (currentId !== payload.chapter && fresh.show) {
            setSession(fresh);
            pendingShow.current = null;
          }
        } catch { /* Keep the current chapter visible when the reconnect fails. */ }
      }
      setError(error);
      return false;
    } finally { inFlight.current = false; setBusy(false); }
  }

  function retryAction() {
    if (!pendingShow.current) return;
    const { action, answer, topic } = pendingShow.current.data;
    return act(action, { ...(answer && { answer }), ...(topic && { topic }) });
  }

  async function finish() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    pendingShow.current = null;
    try {
      setSession(await request('/api/sessions/' + session.id + '/finish', { data: {} }));
      return true;
    } catch (error) { setError(error); }
    finally { inFlight.current = false; setBusy(false); }
  }

  const openGuide = () => guide.current?.showModal();

  return <div className="app page-home">
    <a href="#content" className="skip-link" onClick={event => { event.preventDefault(); main.current?.focus(); }}>본문 바로가기</a>
    <Header onHome={goHome} />
    <main id="content" className="shell main" ref={main} tabIndex={-1}>
      <Home key={homeVisit} session={session} config={config} create={create} send={send} act={act}
        retryAction={retryAction} finish={finish} busy={busy} error={error?.message} canRetry={Boolean(pendingShow.current)} />
    </main>
    <Footer onGuide={openGuide} />
    <Guide dialogRef={guide} aiMode={config?.aiMode} />
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
