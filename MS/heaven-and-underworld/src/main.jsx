import React, { useEffect, useId, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/noto-serif-kr/500.css';
import { characters, serviceName, showSpeakers, topicGroups, topics, zones } from '../shared/catalog.mjs';
import { readingParagraphs } from '../shared/reading.mjs';
import { intakeBirth, readBirthEntry } from './intake.mjs';
import { useStageCaptions } from './captions.mjs';
import { ReadingLibrary, TopicArt } from './reading-library.jsx';
import { Icon, MoonMark } from './salon-icons.jsx';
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
  return <span aria-hidden="true" className={'arrow arrow-' + direction}><Icon name="arrow" /></span>;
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

function Header({ onHome, onBrowse, onGuide, busy }) {
  return <header className="site-header">
    <div className="header-inner shell">
      <a href="#home" className="brand" aria-label={serviceName + ' 홈'} onClick={event => { event.preventDefault(); onHome(); }}>
        <MoonMark />
        <span className="brand-wordmark" translate="no" aria-hidden="true">
          <span className="brand-prefix" lang="en">GOD</span><span className="brand-hanja" lang="ko-Hani">生</span>{' '}
          <span className="brand-name">살롱</span>
        </span>
      </a>
      <nav className="salon-nav" aria-label="주요 메뉴">
        <button type="button" onClick={onBrowse} disabled={busy}><Icon name="grid" size={18} />운세 둘러보기</button>
        <button type="button" aria-label="이용 안내 열기" onClick={onGuide}><Icon name="info" size={22} /></button>
      </nav>
    </div>
  </header>;
}

function Footer({ onGuide }) {
  return <footer className="site-footer shell">
    <button type="button" className="text-link" onClick={onGuide}>서비스 이용 안내</button>
  </footer>;
}

function Home({ session, config, busy, error, canRetry, create, send, act, retryAction, finish, playPoem, main, onHome, onGuide }) {
  const [scene, setScene] = useState('welcome');
  const [intake, setIntake] = useState(null);
  const [birth, setBirth] = useState(birthDefaults);
  const [round, setRound] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const library = useRef(null);
  const chart = useRef(null);
  const result = useRef(null);
  const captions = useStageCaptions();
  const host = captions.line?.speaker || showSpeakers.reading;

  function start(topic) {
    setIntake(topic);
    setRound(old => old + 1);
    setScene('intake');
    captions.clear();
  }

  function openTopic(topic) {
    if (!session?.show || scene === 'intake') {
      start(topic);
      return;
    }
    captions.clear();
    setScene('reading');
    if (topic !== session.topic) act('topic', { topic });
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

  function browse() {
    if (scene === 'reading') setScene('welcome');
    requestAnimationFrame(() => {
      library.current?.focus({ preventScroll: true });
      library.current?.scrollIntoView({ block: 'start', behavior: motionBehavior() });
    });
  }

  useEffect(() => {
    if (scene !== 'welcome') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [scene, round]);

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
    <Header onHome={onHome} onBrowse={browse} onGuide={onGuide} busy={busy} />
    <main id="content" className="shell main" ref={main} tabIndex={-1}>
      <ReadingLibrary hidden={scene === 'reading'} libraryRef={library} onStart={start} onTopic={openTopic} busy={busy}
        session={session} error={error} playPoem={playPoem && round === 0}
        onResume={() => setScene('reading')}>
        {scene === 'intake' && <Intake key={round} initialTopic={intake} birth={birth} onBirthChange={setBirth} config={config}
          create={startReading} busy={busy} onExit={() => setScene('welcome')} />}
      </ReadingLibrary>
      {scene === 'reading' && session && <section className="hero hero-live story-stage story-result"
        data-phase="reading" data-host={host} aria-label="사주 상담">
        <div className="hero-copy">
          <button type="button" className="story-return" disabled={busy} onClick={() => { captions.clear(); setScene('welcome'); }}>
            <Arrow direction="left" /> 첫 화면
          </button>
          {session.show
            ? <ShowReading key={session.show.run} session={session} captions={captions} busy={busy} error={error} canRetry={canRetry}
              act={act} retryAction={retryAction} openChart={() => open(chart)} />
            : <Reading session={session} captions={captions} busy={busy} error={error} send={send}
              openChart={() => open(chart)} showResult={openResult} />}
        </div>
      </section>}
    </main>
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

function CaptionInput({ onAnswer, placeholder, busy, submittedQuestion }) {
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
    <input id="caption-answer" name="question" value={text} autoComplete="off" maxLength={480} placeholder={placeholder}
      onChange={event => setText(event.target.value)} />
    <Button type="submit" variant="gold" disabled={busy || !text.trim()}>질문 보내기</Button>
  </form>;
}

function CaptionChoices({ choices, onChoose, busy }) {
  return <div className="caption-choices">{choices.map(([label, value]) =>
    <button type="button" key={label} disabled={busy} onClick={() => onChoose(value)}>{label}</button>)}</div>;
}

function SceneDialogue({ captions, lines, reply, asking = false, announce = true }) {
  const visible = lines || captions.visible;
  return <div className="caption-dialogue" data-story-reveal>
    {reply && <p className="caption-reply"><strong>{asking ? '내 질문' : '내 답변'}</strong>{reply}</p>}
    <div className="caption-lines" aria-live={announce ? 'polite' : undefined} aria-atomic={announce && asking ? true : undefined}>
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
  const fields = useRef(null);
  const id = useId();
  const prefix = partner ? 'partner.' : '';
  const errorId = id + '-error';
  const zoneLabel = zones.find(([id]) => id === value.zone)?.[1];
  const ambiguous = failure?.code === 'AMBIGUOUS_TIME';

  useEffect(() => {
    if (!failure || busy) return;
    if (failure?.field?.endsWith('zone')) options.current.open = true;
    const invalid = fields.current.querySelector('[aria-invalid="true"]');
    invalid?.focus();
  }, [failure, busy]);

  function change(fields) {
    onChange({ ...value, ambiguity: '', ...fields });
  }

  function editDate(date) {
    const entry = readBirthEntry(date);
    change({ date, ...entry?.calendar });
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

  return <fieldset className="story-birth" ref={fields}>
    <legend className={partner ? undefined : 'sr-only'}>{partner ? '상대 출생 정보' : '내 출생 정보'}</legend>
    <div className="story-date-row">
      <label className="story-field" htmlFor={id + '-date'}><Icon name="calendar" size={17} />{partner ? '상대 생년월일' : '생년월일'}</label>
      <fieldset className="story-calendar">
        <legend className="sr-only">{partner ? '상대 달력' : '달력'}</legend>
        {[['solar', '양력'], ['lunar', '음력']].map(([calendar, label]) => <label key={calendar}>
          <input type="radio" name={id + '-calendar'} checked={value.calendar === calendar}
            onChange={() => change({ calendar, leap: false })} />{label}
        </label>)}
      </fieldset>
      <input className="story-entry birth-date" id={id + '-date'} name={prefix + 'birthDate'} value={value.date} placeholder="0000.00.00"
        autoComplete="off" inputMode="numeric" maxLength={100} aria-invalid={failure?.field?.endsWith('birthDate') || undefined}
        aria-describedby={failure ? errorId : undefined} onChange={event => editDate(event.target.value)} onBlur={blurDate} />
      {value.calendar === 'lunar' && <label className="story-check birth-leap"><input type="checkbox" checked={value.leap}
        onChange={event => change({ leap: event.target.checked })} /> 윤달</label>}
    </div>
    {failure?.field?.endsWith('birthDate') && <p className="story-error" id={errorId} role="alert">{failure.message}</p>}
    <div className="story-time-row">
      <label className="story-field" htmlFor={id + '-time'}><Icon name="clock" size={17} />{partner ? '상대가 태어난 시각' : '태어난 시각'}</label>
      <label className="story-check"><input type="checkbox" checked={value.timeUnknown}
        onChange={event => change({ timeUnknown: event.target.checked })} /> 시각 모름</label>
      <input className="story-entry" id={id + '-time'} name={prefix + 'birthTime'} value={value.time} placeholder="00.00" autoComplete="off"
        inputMode="numeric" maxLength={30} disabled={busy || value.timeUnknown} aria-invalid={failure?.field?.endsWith('birthTime') || undefined}
        aria-describedby={failure ? errorId : undefined} onChange={event => change({ time: event.target.value })} onBlur={blurTime} />
    </div>
    {failure?.field?.endsWith('birthTime') && <p className="story-error" id={errorId} role="alert">{failure.message}</p>}
    <details className="story-options" ref={options}>
      <summary><Icon name="location" size={17} />출생 지역 · {zoneLabel || value.zone || '기타 시간대'}<Icon name="down" size={17} /></summary>
      <label className="story-field">출생 지역과 시간대
        <select value={zoneLabel ? value.zone : 'custom'} onChange={event => change({ zone: event.target.value === 'custom' ? '' : event.target.value })}>
          {zones.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          <option value="custom">기타 시간대 직접 입력</option>
        </select>
      </label>
      {!zoneLabel && <label className="story-field">시간대 이름
        <input value={value.zone} placeholder="시간대 이름" name={prefix + 'zone'} maxLength={80}
          aria-invalid={failure?.field?.endsWith('zone') || undefined} aria-describedby={failure ? errorId : undefined}
          onChange={event => change({ zone: event.target.value })} />
      </label>}
    </details>
    {ambiguous && <label className="story-field">같은 시각 중 어느 쪽이었나요?
      <select value={value.ambiguity} onChange={event => change({ ambiguity: event.target.value })}>
        <option value="">선택해 주세요</option><option value="earlier">첫 번째 시각</option>
        <option value="later">두 번째 시각</option><option value="unknown">어느 쪽인지 모름</option>
      </select>
    </label>}
    {failure && !/birth(Date|Time)$/.test(failure.field) && <p className="story-error" id={errorId} role="alert">{failure.message}</p>}
  </fieldset>;
}

function Intake({ initialTopic, birth, onBirthChange, config, create, busy, onExit }) {
  const [topic, setTopic] = useState(initialTopic);
  const [partner, setPartner] = useState(birthDefaults);
  const [partnerConsent, setPartnerConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [month, setMonth] = useState('');
  const [failure, setFailure] = useState(null);
  const heading = useRef(null);
  const showPartner = topic === 'compatibility' && partnerConsent;
  const partnerError = failure?.field?.startsWith('partner.');
  const birthError = /(?:birthDate|birthTime|calendar|zone)$/.test(failure?.field || '');

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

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
      return;
    }
    setFailure(null);
    const error = await create({
      topic, fullReading: true, speaker: showSpeakers.reading, month, consent: true, aiConsent,
      birth: own.birth, partner: other.birth || null
    });
    if (error) setFailure(error);
  }

  return <section className="story-scene moonlight-intake">
    <form className="story-scene-content story-form" aria-label="출생 정보" noValidate onSubmit={submit}>
      <fieldset className="story-form-fields" disabled={busy}>
        <div className="story-scene-top">
          <h1 ref={heading} tabIndex={-1}>태어난 때를 알려줘</h1>
          <button type="button" className="story-return" aria-label="뒤로" onClick={onExit}><Icon name="close" size={22} /></button>
        </div>
        <BirthFields value={birth} onChange={editBirth} busy={busy} failure={birthError && !partnerError ? failure : null} />
        <label className="story-field intake-topic"><span><Icon name="star" size={17} />살펴볼 운</span>
          <select name="topic" value={topic} onChange={event => { setTopic(event.target.value); setFailure(null); }}>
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
        {config?.aiAvailable && <details className="story-options">
          <summary>Gemini 사용 설정</summary>
          <label className="story-check"><input type="checkbox" checked={aiConsent}
            onChange={event => setAiConsent(event.target.checked)} /> {config.aiMode === 'free'
              ? 'Gemini가 만든 공통 장면과 대사를 함께 볼게요.'
              : 'Gemini 사주 풀이에 주제와 계산에서 얻은 일부 상징·질문 유형을 보내는 데 동의해요.'}</label>
        </details>}
        {failure && !birthError && <p className="story-error" role="alert">{failure.message}</p>}
        <Button type="submit" className="moonlight-submit">
          {busy ? '풀이를 펼치는 중…' : '사주 풀이 보기'} <Arrow />
        </Button>
        <p className="story-note"><Icon name="lock" size={14} />출생 정보는 사주 계산에 사용해요.</p>
      </fieldset>
    </form>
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
  return <section className="saju-reading" aria-label="사주 풀이" data-story-reveal>
    <div>
      <h3 className="sr-only">염라대왕의 풀이</h3>
      {episode.fact && <p className="saju-fact">{episode.fact.split(' · ').map((fact, index) =>
        <React.Fragment key={index}>{index > 0 && ' · '}<span>{fact}</span></React.Fragment>)}</p>}
    </div>
    {readingParagraphs(episode).map(paragraph => <p key={paragraph}>{paragraph}</p>)}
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

function ShowReading({ session, captions, busy, error, canRetry, act, retryAction, openChart }) {
  const { episodes, questions, initialError } = session.show;
  const episode = episodes.at(-1);
  const complete = Boolean(episode && episode.chapter.number === episode.chapter.total);
  const question = questions.at(-1);
  const title = session.topic === 'life' ? '전체 사주 풀이' : `${topics[session.topic].label} 풀이`;
  const heading = useRef(null);
  const panel = useRef(null);
  const answerRegion = useRef(null);
  const lastQuestion = useRef(question?.id);
  const line = question?.replies[0] || episodes[0]?.replies[0];
  const present = captions.present;
  useStoryReveal(panel, episodes.length);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, []);

  useEffect(() => {
    if (episode && !complete && !busy && !error && !initialError) act('next');
  }, [episode, complete, busy, error, initialError, act]);

  useEffect(() => {
    if (line) present({ speaker: line.speaker, text: line.message, emotion: line.emotion });
  }, [line, present]);

  useEffect(() => {
    if (!question || lastQuestion.current === question.id) return;
    lastQuestion.current = question.id;
    answerRegion.current?.focus({ preventScroll: true });
    answerRegion.current?.scrollIntoView({ block: 'nearest', behavior: motionBehavior() });
  }, [question]);

  function jump(event, id) {
    event.preventDefault();
    const chapter = document.getElementById(id);
    chapter?.focus({ preventScroll: true });
    chapter?.scrollIntoView({ block: 'start', behavior: motionBehavior() });
  }

  return <section className="show-stage">
    <header className="show-heading">
      <TopicArt topic={session.topic} className="reading-landscape" />
      <div className="show-heading-tools">
        <h2 tabIndex={-1} ref={heading}>{title}</h2>
        {episode && <button type="button" className="scene-link show-chart" onClick={openChart}><Icon name="book" size={17} />만세력 보기</button>}
      </div>
    </header>
    {complete && <nav className="reading-chapter-nav" aria-label="풀이 목차">
      {episodes.map(({ chapter }) => <a key={chapter.id} href={`#reading-${chapter.id}`}
        onClick={event => jump(event, 'reading-' + chapter.id)}>{chapter.title}</a>)}
    </nav>}
    <div className="reading-chapters" ref={panel}>
      {episodes.map((item, index) => <article className="show-panel reading-chapter" key={item.chapter.id}
        id={`reading-${item.chapter.id}`} aria-labelledby={`chapter-${item.chapter.id}`} tabIndex={-1}>
        <h3 id={`chapter-${item.chapter.id}`}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{item.chapter.title}</h3>
        {index === 0 && <>
          <ComicOpening episode={item} />
          <details className="comic-chart">
            <summary>내 사주 글자와 오행</summary>
            <NatalOverview chart={session.chart} />
            <ElementBalance chart={session.chart} />
          </details>
        </>}
        <SajuReading episode={item} />
        <SceneDialogue captions={captions} lines={item.replies} announce={false} />
      </article>)}
    </div>
    {(error || initialError) && <div className="show-retry">
      <p className="caption-error" role="alert">{error || '첫 풀이를 불러오지 못했어요.'}</p>
      {(canRetry || !complete) && <Button variant="glass" disabled={busy}
        onClick={() => canRetry ? retryAction() : act('next')}>다시 시도</Button>}
    </div>}
    {!complete && !error && !initialError && <p className="show-pending" role="status">풀이를 펼치는 중이에요…</p>}
    {complete && episodes.some(item => item.modelReadingUnavailable) &&
      <p className="reading-source-note">일부 장은 Gemini 응답을 가져오지 못해 명식으로 계산한 기본 풀이를 표시했어요.</p>}
    {complete && <section className="topic-dialogue" aria-labelledby="topic-dialogue-title">
      <h3 id="topic-dialogue-title">옥황상제와 대화</h3>
      {questions.length === 0 ? <p className="topic-invitation">이 풀이에서 더 궁금한 점이 있소?</p> : <div className="topic-answers">
        {questions.map(item => <article key={item.id} className="question-answer" tabIndex={-1}
          ref={item.id === question.id ? answerRegion : undefined}>
          <SceneDialogue captions={captions} lines={item.replies} reply={item.answer} asking announce={false} />
        </article>)}
      </div>}
      <CaptionInput onAnswer={answer => act('question', { answer })} submittedQuestion={question} busy={busy}
        placeholder={question ? '이어서 물어보기' : '옥황상제에게 물어보기'} />
    </section>}
    <details className="show-topics">
      <summary>다른 운 보기</summary>
      {topicGroups.map(group => <div key={group.id}>
        <h3>{group.label}</h3>
        <CaptionChoices choices={group.topics.filter(item => item.id !== session.topic).map(item => [item.label, item.id])}
          busy={busy} onChoose={topic => act('topic', { topic })} />
      </div>)}
    </details>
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
    <Home key={homeVisit} playPoem={homeVisit === 0} session={session} config={config} create={create} send={send} act={act}
      main={main} onHome={goHome} onGuide={openGuide} retryAction={retryAction} finish={finish} busy={busy}
      error={error?.message} canRetry={Boolean(pendingShow.current)} />
    <Footer onGuide={openGuide} />
    <Guide dialogRef={guide} aiMode={config?.aiMode} />
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
