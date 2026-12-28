import React, { useEffect, useId, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/noto-serif-kr/500.css';
import { characters, serviceName, showSpeakers, topicGroups, topics, zones } from '../shared/catalog.mjs';
import { intakeBirth, readBirthEntry } from './intake.mjs';
import { useStageCaptions } from './captions.mjs';
import { ReadingLibrary } from './reading-library.jsx';
import './styles.css';
import './story.css';

const activeKey = 'heaven-underworld.active.v1';
const isFirebaseBuild = import.meta.env.MODE === 'firebase';
const monthNames = Array.from({ length: 12 }, (_, index) => index + 1);
async function request(path, options) {
  if (isFirebaseBuild) {
    const { hostingRequest } = await import('./firebase-demo.mjs');
    return hostingRequest(path, options);
  }
  const res = await fetch(path, {
    method: options?.method || (options ? 'POST' : 'GET'),
    ...(options?.data ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(options.data) } : {}),
    signal: AbortSignal.timeout(path === '/api/sessions' && options?.data?.openingQuestion ? 45000 : 25000)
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

function useStoryReveal(container, scene) {
  useEffect(() => {
    if (!container.current || motionBehavior() === 'instant' || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-story-entered', '');
        observer.unobserve(entry.target);
      }
    }, { threshold: .12 });
    for (const panel of container.current.querySelectorAll('[data-story-reveal]')) {
      if (!panel.hasAttribute('data-story-entered')) observer.observe(panel);
    }
    return () => observer.disconnect();
  }, [container, scene]);
}

function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props}>{children}</button>;
}

function Header({ onHome }) {
  return <header className="site-header">
    <div className="header-inner shell">
      <a href="#home" className="brand" aria-label={serviceName + ' 홈'} onClick={event => { event.preventDefault(); onHome(); }}>
        <span className="brand-mark" aria-hidden="true">☾<i>✦</i></span>
        <span className="brand-wordmark" aria-hidden="true">
          <span className="brand-prefix" lang="en">GOD</span><span className="brand-hanja" lang="ko-Hani">生</span>{' '}
          <span className="brand-name">살롱</span>
        </span>
      </a>
    </div>
  </header>;
}

function Footer({ onGuide }) {
  return <footer className="site-footer shell">
    <button type="button" className="text-link" onClick={onGuide}>서비스 이용 안내</button>
  </footer>;
}

function Home({ session, config, busy, error, canRetry, create, send, act, retryAction, finish, playPoem }) {
  const [scene, setScene] = useState('welcome');
  const [intake, setIntake] = useState(null);
  const [birth, setBirth] = useState(birthDefaults);
  const [round, setRound] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const stage = useRef(null);
  const chart = useRef(null);
  const result = useRef(null);
  const captions = useStageCaptions();
  const host = captions.line?.speaker || showSpeakers.reading;

  function start(topic, initialStep = 'greeting') {
    setIntake({ topic, initialStep });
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

  async function startReading(data) {
    const failure = await create(data);
    if (!failure) {
      captions.clear();
      setScene('reading');
    }
    return failure;
  }

  return <>
    <ReadingLibrary hidden={active} onStart={start} busy={busy} session={session} error={error} playPoem={playPoem && round === 0}
      onResume={() => setScene('reading')} />
    {scene === 'intake' && <div className="story-stage" ref={stage}>
      <Intake key={round} initialTopic={intake.topic} initialStep={intake.initialStep} birth={birth} onBirthChange={setBirth} config={config}
        create={startReading} busy={busy} onExit={() => setScene('welcome')} />
    </div>}
    {scene === 'reading' && session && <section className="hero hero-live story-stage story-result" ref={stage}
      data-phase="reading" data-host={host} aria-label="사주 상담">
      <div className="hero-copy">
        <button type="button" className="story-return" disabled={busy} onClick={() => { captions.clear(); setScene('welcome'); }}>
          <Arrow direction="left" /> 첫 화면
        </button>
        {session.show
          ? <ShowReading session={session} captions={captions} busy={busy} error={error} canRetry={canRetry}
            act={act} retryAction={retryAction} openChart={() => open(chart)} showResult={openResult} />
          : <Reading session={session} captions={captions} busy={busy} error={error} send={send}
            openChart={() => open(chart)} showResult={openResult} />}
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
        onRestart={() => { result.current?.close(); setBirth(birthDefaults); start(session.topic); }} />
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

function SceneDialogue({ captions, lines, reply, asking = false }) {
  const visible = lines || captions.visible;
  return <div className="caption-dialogue" data-story-reveal>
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

const birthDefaults = { date: '', time: '', timeUnknown: false, calendar: 'solar', leap: false, zone: 'Asia/Seoul', ambiguity: '' };

function birthInput(value) {
  const date = readBirthEntry(value.date);
  if (!date) return { error: { field: 'birthDate', message: '생년월일을 0000.00.00 형식으로 적어 주세요.' } };
  const calendar = date.calendar || value;
  const [year, month, day] = date.date.split('-').map(Number);
  if (calendar.calendar === 'solar' && new Date(Date.UTC(year, month - 1, day)).getUTCDate() !== day) {
    return { error: { field: 'birthDate', message: '실제 달력에 있는 날짜를 입력해 주세요.' } };
  }
  const time = value.time.trim();
  const unknown = value.timeUnknown || value.ambiguity === 'unknown';
  const entry = unknown || !time ? date : readBirthEntry(`${date.date} ${time}`);
  if (!entry) return { error: { field: 'birthTime', message: '태어난 시각은 00.00 형식으로 적어 주세요.' } };
  return intakeBirth({ ...value, ...calendar, ambiguity: unknown ? 'unknown' : value.ambiguity }, entry);
}

function BirthFields({ value, onChange, busy, failure, partner = false }) {
  const options = useRef(null);
  const errorId = useId();
  const zoneLabel = zones.find(([id]) => id === value.zone)?.[1];
  const ambiguous = failure?.code === 'AMBIGUOUS_TIME';

  useEffect(() => {
    if (failure?.field?.endsWith('zone')) options.current.open = true;
  }, [failure]);

  function change(fields) {
    onChange({ ...value, ambiguity: '', ...fields });
  }

  function blurDate() {
    const entry = readBirthEntry(value.date);
    if (entry) onChange({
      ...value, ...entry.calendar, date: entry.date.replaceAll('-', '.'),
      time: entry.time ? entry.time.replace(':', '.') : value.time
    });
  }

  function blurTime() {
    const entry = readBirthEntry(`2000.01.01 ${value.time.trim()}`);
    if (entry?.time) onChange({ ...value, time: entry.time.replace(':', '.') });
  }

  return <fieldset className="story-birth">
    <legend className={partner ? undefined : 'sr-only'}>{partner ? '상대 출생 정보' : '내 출생 정보'}</legend>
    <div className="story-date-row">
      <label className="story-field">{partner ? '상대 생년월일' : '생년월일'}
        <input value={value.date} placeholder="0000.00.00" autoComplete="off" inputMode="numeric" maxLength={100}
          aria-invalid={failure?.field?.endsWith('birthDate') || undefined} aria-describedby={failure ? errorId : undefined}
          onChange={event => change({ date: event.target.value })} onBlur={blurDate} />
      </label>
      <label className="story-field">달력
        <select value={value.leap ? 'leap' : value.calendar}
          onChange={event => change({ calendar: event.target.value === 'solar' ? 'solar' : 'lunar', leap: event.target.value === 'leap' })}>
          <option value="solar">양력</option><option value="lunar">음력</option><option value="leap">음력 윤달</option>
        </select>
      </label>
    </div>
    <div className="story-time-row">
      <label className="story-field">{partner ? '상대가 태어난 시각' : '태어난 시각'}
        <input value={value.time} placeholder="00.00" autoComplete="off" inputMode="numeric" maxLength={30}
          disabled={busy || value.timeUnknown} aria-invalid={failure?.field?.endsWith('birthTime') || undefined}
          aria-describedby={failure ? errorId : undefined} onChange={event => change({ time: event.target.value })} onBlur={blurTime} />
      </label>
      <label className="story-check"><input type="checkbox" checked={value.timeUnknown}
        onChange={event => change({ timeUnknown: event.target.checked })} /> 시각 모름</label>
    </div>
    <details className="story-options" ref={options}>
      <summary>출생 지역 · {zoneLabel || value.zone || '기타 시간대'}</summary>
      <label className="story-field">출생 지역과 시간대
        <select value={zoneLabel ? value.zone : 'custom'} onChange={event => change({ zone: event.target.value === 'custom' ? '' : event.target.value })}>
          {zones.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          <option value="custom">기타 시간대 직접 입력</option>
        </select>
      </label>
      {!zoneLabel && <label className="story-field">시간대 이름
        <input value={value.zone} placeholder="시간대 이름" maxLength={80} onChange={event => change({ zone: event.target.value })} />
      </label>}
    </details>
    {ambiguous && <label className="story-field">같은 시각 중 어느 쪽이었나요?
      <select value={value.ambiguity} onChange={event => change({ ambiguity: event.target.value })}>
        <option value="">선택해 주세요</option><option value="earlier">첫 번째 시각</option>
        <option value="later">두 번째 시각</option><option value="unknown">어느 쪽인지 모름</option>
      </select>
    </label>}
    {failure && <p className="story-error" id={errorId} role="alert">{failure.message}</p>}
  </fieldset>;
}

function Intake({ initialTopic, initialStep, birth, onBirthChange, config, create, busy, onExit }) {
  const [step, setStep] = useState(initialStep);
  const [topic, setTopic] = useState(initialTopic);
  const [partner, setPartner] = useState(birthDefaults);
  const [partnerConsent, setPartnerConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [month, setMonth] = useState('');
  const [question, setQuestion] = useState('');
  const [failure, setFailure] = useState(null);
  const heading = useRef(null);
  const previousStep = { greeting: null, birth: initialStep === 'greeting' ? 'greeting' : null, question: 'birth' }[step];
  const host = step === 'question' ? showSpeakers.question : showSpeakers.reading;
  const showPartner = topic === 'compatibility' && partnerConsent;
  const partnerError = failure?.field?.startsWith('partner.');
  const birthError = /(?:birthDate|birthTime|calendar|zone)$/.test(failure?.field || '');

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('.story-stage')?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [step]);

  function editBirth(next, isPartner = false) {
    const previous = isPartner ? partner : birth;
    (isPartner ? setPartner : onBirthChange)(next);
    const changed = ['date', 'time', 'timeUnknown', 'calendar', 'leap', 'zone'].some(key => previous[key] !== next[key]);
    if (changed && failure && Boolean(partnerError) === isPartner) setFailure(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const own = birthInput(birth);
    const other = showPartner ? birthInput(partner) : {};
    const inputError = own.error || (other.error && { ...other.error, field: 'partner.' + other.error.field });
    if (inputError) {
      setFailure(inputError);
      setStep('birth');
      return;
    }
    if (step === 'birth') {
      setFailure(null);
      setStep('question');
      return;
    }
    const error = await create({
      topic, openingQuestion: event.nativeEvent.submitter?.value === 'skip' ? '' : question.trim(),
      speaker: showSpeakers.reading, month, consent: true, aiConsent, birth: own.birth, partner: other.birth || null
    });
    if (error) {
      setFailure(error);
      if (error.field) setStep('birth');
    }
  }

  return <section className="story-scene" data-step={step} data-host={host} key={step}>
    <div className="story-scene-art" aria-hidden="true">
      {step === 'birth' ? <Portrait person={host} pose="bust" /> : <div className="story-figure">
        <Portrait person={host} />
        <Portrait person={host} emotion="smile" className="story-expression" />
      </div>}
    </div>
    <div className="story-scene-top">
      <button type="button" className="story-return" disabled={busy} onClick={() => {
        if (previousStep) { setFailure(null); setStep(previousStep); }
        else onExit();
      }}><Arrow direction="left" /> 뒤로</button>
      <span>{characters[host].name}</span>
    </div>
    {step === 'greeting' ? <div className="story-scene-content story-greeting">
      <h1 ref={heading} tabIndex={-1}><span className="story-line">왔느냐.</span><br />{' '}<span className="story-line">네 사주, 한 장씩 열어보자.</span></h1>
      <Button variant="gold" onClick={() => setStep('birth')}>출생 정보 입력 <Arrow /></Button>
    </div> : <form className="story-scene-content story-form" aria-label={step === 'birth' ? '출생 정보' : '풀이 전에 물어보기'}
      noValidate onSubmit={submit}>
      <fieldset className="story-form-fields" disabled={busy}>
        {step === 'birth' ? <>
          <h1 ref={heading} tabIndex={-1}>언제 태어났느냐?</h1>
          <BirthFields value={birth} onChange={editBirth} busy={busy} failure={birthError && !partnerError ? failure : null} />
          <label className="story-field">살펴볼 운
            <select value={topic} onChange={event => { setTopic(event.target.value); setFailure(null); }}>
              {topicGroups.map(group => <optgroup key={group.id} label={group.label}>
                {group.topics.map(({ id }) => <option key={id} value={id}>{id === 'life' ? '전체 사주' : topics[id].label}</option>)}
              </optgroup>)}
            </select>
          </label>
          {topic === 'month' && <label className="story-field">살펴볼 달
            <select value={month} onChange={event => setMonth(event.target.value)}>
              <option value="">이번 달</option>{monthNames.map(value => <option key={value} value={value}>{value}월</option>)}
            </select>
          </label>}
          {topic === 'compatibility' && <label className="story-check">
            <input type="checkbox" checked={partnerConsent} onChange={event => { setPartnerConsent(event.target.checked); setFailure(null); }} />
            동의한 상대의 출생 정보도 함께 볼게요.
          </label>}
          {showPartner && <BirthFields value={partner} onChange={next => editBirth(next, true)} busy={busy} partner
            failure={birthError && partnerError ? failure : null} />}
        </> : <>
          <h1 ref={heading} tabIndex={-1}><span className="story-line">마음에 걸리는 게 있소?</span></h1>
          <label className="story-field">옥황상제에게 물어보기 (선택)
            <textarea value={question} maxLength={200} rows={3} onChange={event => setQuestion(event.target.value)} />
          </label>
          {config?.aiAvailable && <label className="story-check"><input type="checkbox" checked={aiConsent}
            onChange={event => setAiConsent(event.target.checked)} /> {config.aiMode === 'free'
              ? 'Gemini가 만든 공통 장면과 대사를 함께 볼게요.'
              : 'Gemini 사주 풀이에 주제와 계산에서 얻은 일부 상징·질문 유형을 보내는 데 동의해요.'}</label>}
          <p className="story-note">출생 정보는 사주 계산에 사용해요.</p>
        </>}
        {failure && !birthError && <p className="story-error" role="alert">{failure.message}</p>}
        <Button type="submit" variant="gold">{busy ? '풀이를 펼치는 중…' : step === 'birth' ? '다음' : '사주 풀이 보기'} <Arrow /></Button>
        {step === 'question' && question.trim() && <button type="submit" className="story-skip" value="skip">질문 없이 보기</button>}
      </fieldset>
    </form>}
  </section>;
}

function Reading({ session, captions, busy, error, send, openChart, showResult }) {
  const turn = session.turns.at(-1);
  const last = turn?.response || session.opening;
  const asking = turn?.kind === 'question';
  const present = captions.present;
  useEffect(() => {
    const speaker = asking ? showSpeakers.question : showSpeakers.reading;
    const line = session.result && !asking ? { text: '풀이 정리해 뒀어. 필요한 대목부터 다시 펼쳐 봐.' }
      : last.replies.find(reply => reply.speaker === speaker) || last.replies[0] || last.question;
    if (line) present({ ...line, speaker });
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

function SajuReading({ episode }) {
  const reading = episode.reading;
  return <section className="saju-reading" aria-label="사주 풀이" data-story-reveal>
    <div>
      <h3>염라대왕의 풀이</h3>
      {episode.fact && <p className="saju-fact">{episode.fact}</p>}
      <p>{episode.interpretation || reading?.core}</p>
    </div>
    {reading && <details className="saju-reflection">
      <summary>일상에 적용하기</summary>
      {reading.core !== episode.interpretation && <p>{reading.core}</p>}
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

function ComicOpening({ episode }) {
  return <div className="comic-opening" data-story-reveal>
    <div className="comic-art" aria-hidden="true"><Portrait person={showSpeakers.reading} pose="bust" /></div>
    <p className="show-scenario">{episode.scene}</p>
  </div>;
}

function ElementBalance({ chart }) {
  const total = chart.elements.reduce((sum, element) => sum + element.count, 0);
  return <div className="comic-elements">
    <h3>오행의 겉글자</h3>
    <ul aria-label="오행별 겉글자 개수">
      {chart.elements.map(element => <li key={element.id} data-element={element.id}>
        <span>{element.hanja}<small>{element.name}</small></span>
        <progress className="element-track" value={element.count} max={total} aria-hidden="true" />
        <strong>{element.count}</strong>
      </li>)}
    </ul>
  </div>;
}

function ShowReading({ session, captions, busy, error, canRetry, act, retryAction, openChart, showResult }) {
  const { episodes, questions, initialError } = session.show;
  const episode = episodes.at(-1);
  const chapter = episode?.chapter;
  const chapterQuestions = questions.filter(item => item.chapter === chapter?.id);
  const question = chapterQuestions.at(-1);
  const openingAnswer = chapterQuestions.find(item => item.opening);
  const [dismissedQuestion, setDismissedQuestion] = useState(null);
  const questionPanel = question && !question.opening && question.id !== dismissedQuestion ? question : null;
  const [selecting, setSelecting] = useState(false);
  const input = useRef(null);
  const heading = useRef(null);
  const panel = useRef(null);
  const answerRegion = useRef(null);
  const lastChapter = useRef(null);
  const speaker = questionPanel ? showSpeakers.question : showSpeakers.reading;
  const replies = questionPanel?.replies || episode?.replies;
  const line = replies?.find(reply => reply.speaker === speaker);
  const present = captions.present;
  const panelKey = questionPanel ? 'answer-' + questionPanel.id : 'reading-' + chapter?.id;
  useStoryReveal(panel, panelKey);

  useEffect(() => {
    if (!chapter) return;
    if (lastChapter.current !== chapter.id) {
      setSelecting(false);
      heading.current?.focus({ preventScroll: true });
      if (lastChapter.current) heading.current?.scrollIntoView({ block: 'nearest', behavior: motionBehavior() });
    }
    lastChapter.current = chapter.id;
  }, [chapter]);

  useEffect(() => {
    if (line) present({ speaker: line.speaker, text: line.message, emotion: line.emotion });
  }, [line, present]);

  useEffect(() => {
    if (!questionPanel) return;
    answerRegion.current?.focus({ preventScroll: true });
    answerRegion.current?.scrollIntoView({ block: 'nearest', behavior: motionBehavior() });
  }, [questionPanel]);

  function ask(answer) {
    return act('question', { answer });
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
    </header>
    {episode && <div className="show-panel" ref={panel} key={panelKey}>
      {!questionPanel && <>
        <ComicOpening episode={episode} />
        {chapter.number === 1 && <details className="comic-chart">
          <summary>내 사주 글자와 오행</summary>
          <NatalOverview chart={session.chart} />
          <ElementBalance chart={session.chart} />
        </details>}
        <SajuReading episode={episode} />
      </>}
      {questionPanel ? <section className="question-answer" aria-label="질문에 대한 답변" tabIndex={-1} ref={answerRegion}>
        <SceneDialogue captions={captions} lines={line ? [line] : []} reply={question.answer} asking />
        {question.suggestions?.length > 0 && <CaptionChoices choices={question.suggestions.map(value => [value, value])} onChoose={ask} busy={busy} />}
      </section> : <SceneDialogue captions={captions} lines={line ? [line] : []} />}
      {!questionPanel && openingAnswer && <section className="question-answer opening-answer" aria-label="처음에 남긴 질문에 대한 답변">
        <SceneDialogue captions={captions} lines={openingAnswer.replies} reply={openingAnswer.answer} asking />
        {openingAnswer.suggestions?.length > 0 && <CaptionChoices choices={openingAnswer.suggestions.map(value => [value, value])} onChoose={ask} busy={busy} />}
      </section>}
      {questionPanel && <button type="button" className="scene-link show-back" onClick={() => setDismissedQuestion(questionPanel.id)}>듣던 사주 풀이로 돌아가기</button>}
    </div>}
    {(error || (initialError && !episode)) && <div className="show-retry">
      <p className="caption-error" role="alert">{error || '첫 풀이를 불러오지 못했어요.'}</p>
      {(canRetry || !episode) && <Button variant="glass" disabled={busy} onClick={() => canRetry ? retryAction() : act('next')}>다시 시도</Button>}
    </div>}
    {busy && <p className="show-pending" role="status">내용을 불러오는 중이에요…</p>}
    <div className="show-actions">
      {episode && <Button variant="gold" disabled={busy} onClick={() => onLastChapter ? showResult() : act('next')}>
        {onLastChapter ? '사주 풀이 전체 보기' : '다음 풀이'} <Arrow />
      </Button>}
      <Button variant="glass" disabled={!episode || busy} onClick={() => input.current?.focus()}>옥황상제에게 질문</Button>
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
      busy={busy || !episode} placeholder={questionPanel ? '이어서 궁금한 점을 적어 주세요' : '궁금한 점을 적어 주세요'} />
  </section>;
}

function Result({ session, onRestart }) {
  const [showContents, setShowContents] = useState(false);
  const book = useRef(null);
  const chapters = session.show?.episodes ?? [];
  const sections = [
    ...(chapters.length ? chapters.map(episode => [episode.chapter.id, episode.chapter.title, episode])
      : [['traditional', '사주 풀이']]),
    ['underworld', '염라대왕의 조언'], ['chart', '나의 만세력']
  ];
  useStoryReveal(book, session.result);

  function jump(id) {
    setShowContents(false);
    const section = book.current.querySelector(`#report-${id}`);
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start', behavior: motionBehavior() });
  }

  return <>
    <header className="book-header">
      <h2>{session.result.title}</h2>
      <form method="dialog"><button className="scene-link">닫기</button></form>
    </header>
    <div className="book-page story-collection" ref={book} aria-label="이어 읽는 사주 풀이">
      {sections.map(([id, title, episode]) => <article key={id} id={'report-' + id} tabIndex={-1} className="book-excerpt">
        {id === 'chart' ? <div className="chart-stack book-chart">
          <ChartCard chart={session.chart} heading={title} />
          {session.partner && session.topic === 'compatibility' && <ChartCard chart={session.partner} heading="상대의 만세력" />}
          <Button variant="gold" onClick={onRestart}>새 사주 보기</Button>
        </div> : <>
          <h3>{title}</h3>
          {episode ? <><ComicOpening episode={episode} /><SajuReading episode={episode} /></>
            : <p>{session.result[id]}</p>}
        </>}
      </article>)}
    </div>
    {showContents && <nav className="book-contents" id="book-contents" aria-label="사주 풀이 목차">{sections.map(([id, title]) =>
      <button type="button" key={id} onClick={() => jump(id)}>{title}</button>)}</nav>}
    <nav className="story-book-footer" aria-label="사주 풀이 이동">
      <button type="button" className="scene-link" aria-expanded={showContents} aria-controls={showContents ? 'book-contents' : undefined}
        onClick={() => setShowContents(!showContents)}>목차</button>
      <button type="button" className="scene-link" onClick={() => jump(sections[0][0])}>첫 이야기로 ↑</button>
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
      <Home key={homeVisit} playPoem={homeVisit === 0} session={session} config={config} create={create} send={send} act={act}
        retryAction={retryAction} finish={finish} busy={busy} error={error?.message} canRetry={Boolean(pendingShow.current)} />
    </main>
    <Footer onGuide={openGuide} />
    <Guide dialogRef={guide} aiMode={config?.aiMode} />
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
