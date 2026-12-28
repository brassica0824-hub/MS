import React, { useEffect, useRef, useState } from 'react';
import { topicGroups, topics } from '../shared/catalog.mjs';
import { showTopics } from '../server/show-content.mjs';

const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/g, '');
const featuredTopics = [
  { id: 'life', heading: '나의 사주를 펼치다', showHosts: true },
  { id: 'love', heading: '마음이 가는 쪽으로' },
  { id: 'wealth', heading: '돈이 드나드는 자리' },
  { id: 'year', heading: '한 해를 건너는 법' }
];

const groups = topicGroups.map(group => ({
  ...group,
  topics: group.topics.map(topic => {
    const chapters = showTopics[topic.id].map(({ title }) => title);
    return { ...topic, chapters, searchText: normalize([topic.label, topic.prompt, ...chapters].join(' ')) };
  })
}));

function TopicArt({ topic, className, showHosts = false, lazy = false }) {
  return <img className={`topic-art ${className}`} alt="" decoding="async"
    src={showHosts ? '/characters/hero.webp' : `/characters/topics/${topic}.webp`}
    width={showHosts ? 1536 : 512} height={showHosts ? 1024 : 336}
    data-portrait={showHosts || undefined} loading={lazy ? 'lazy' : undefined} />;
}

function FeaturedReadings({ onSelect }) {
  const [index, setIndex] = useState(0);
  const origin = useRef(null);
  const reading = featuredTopics[index];
  const length = featuredTopics.length;

  function turn(offset) {
    setIndex(current => (current + offset + length) % length);
  }

  function finishSwipe(event) {
    const point = event.changedTouches[0];
    if (!origin.current || !point) return;
    const dx = point.clientX - origin.current[0];
    const dy = point.clientY - origin.current[1];
    origin.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
  }

  return <section className="featured-reading" aria-label="추천 상담"
    onTouchStart={event => { const { clientX, clientY } = event.touches[0]; origin.current = [clientX, clientY]; }}
    onTouchEnd={finishSwipe} onTouchCancel={() => { origin.current = null; }}>
    <TopicArt className="featured-art" topic={reading.id} showHosts={reading.showHosts} />
    <div className="featured-copy" aria-live="polite">
      <p className="featured-label">{topics[reading.id].label}</p>
      <h1>{reading.heading}</h1>
      <button type="button" className="button featured-action" aria-haspopup="dialog" onClick={() => onSelect(reading.id)}>
        이 상담 보기 <span aria-hidden="true">↗</span>
      </button>
    </div>
    <div className="featured-controls" role="group" aria-label="추천 상담 넘기기">
      <button aria-label="이전 추천 상담" type="button" onClick={() => turn(-1)}>←</button>
      <span aria-live="polite">{index + 1} <span aria-hidden="true">/</span><span className="sr-only">번째, 전체</span> {length}</span>
      <button aria-label="다음 추천 상담" type="button" onClick={() => turn(1)}>→</button>
    </div>
  </section>;
}

export function ReadingLibrary({ hidden, busy, session, error, onStart, onResume }) {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const details = useRef(null);
  const listing = useRef(null);
  const query = normalize(search);
  const matches = groups
    .filter(group => category === 'all' || group.id === category)
    .map(group => ({ ...group, topics: group.topics.filter(topic => topic.searchText.includes(query)) }))
    .filter(group => group.topics.length);

  useEffect(() => {
    if (selected && !details.current.open) details.current.showModal();
  }, [selected]);

  function pickCategory(next) {
    setCategory(next);
    listing.current?.scrollIntoView({ block: 'start' });
  }

  function showTopic(id) {
    const group = groups.find(item => item.topics.some(topic => topic.id === id));
    setSelected({ ...group.topics.find(topic => topic.id === id), group: group.label });
  }

  function start() {
    details.current.close();
    onStart(selected.id);
  }

  return <section className="reading-library" aria-labelledby="library-title" hidden={hidden}>
    <div className="library-toolbar">
      <div className="library-filters" role="group" aria-label="상담 주제 분류">
        <button type="button" aria-pressed={category === 'all'} onClick={() => pickCategory('all')}>전체</button>
        {groups.map(group => <button key={group.id} type="button" aria-pressed={category === group.id}
          onClick={() => pickCategory(group.id)}>{group.label}</button>)}
      </div>
    </div>

    <FeaturedReadings onSelect={showTopic} />

    <div className="guide-strip">
      {session && <button type="button" className="guide-resume" onClick={onResume} disabled={busy}>
        사주 풀이 이어가기 <span aria-hidden="true">· {topics[session.topic].label}</span>
      </button>}
      <button type="button" className="guide-pick" onClick={() => onStart()} disabled={busy}>
        <span aria-hidden="true" className="portrait underworld" />
        <strong>바로 사주 보기</strong>
      </button>
    </div>
    {error && <p className="hero-error" role="alert">{error}</p>}

    <div ref={listing} id="reading-library" className="library-listing">
      <div className="library-heading">
        <h2 id="library-title">상담 주제</h2>
        <div className="library-search">
          <label className="sr-only" htmlFor="library-search">상담 주제 검색</label>
          <input type="search" id="library-search" value={search} onChange={event => setSearch(event.target.value)}
            placeholder="주제 검색" autoComplete="off" />
        </div>
      </div>
      <div className="library-results">
        {matches.map(group => <div className="library-group" key={group.id}>
          {category === 'all' && <h3>{group.label}</h3>}
          <ul className="library-grid">
            {group.topics.map(topic => <li key={topic.id}>
              <button className="topic-card" type="button" onClick={() => showTopic(topic.id)} aria-haspopup="dialog">
                <TopicArt className="topic-card-art" topic={topic.id} lazy />
                <span className="topic-card-text">
                  <strong>{topic.label}</strong>
                  <span className="topic-arrow" aria-hidden="true">↗</span>
                </span>
              </button>
            </li>)}
          </ul>
        </div>)}
        {!matches.length && <p className="library-empty" role="status">해당하는 주제가 없어요. 다른 검색어로 찾아보세요.</p>}
      </div>
    </div>

    <dialog ref={details} className="topic-detail" aria-labelledby="topic-detail-title" onClose={() => setSelected(null)}>
      {selected && <>
        <header className="topic-detail-cover">
          <TopicArt className="topic-detail-art" topic={selected.id} />
          <div className="topic-detail-heading">
            <p className="topic-detail-group">{selected.group}</p>
            <h2 id="topic-detail-title">{selected.label}</h2>
          </div>
          <form method="dialog"><button className="text-link" aria-label="닫기">닫기</button></form>
        </header>
        <div className="guide-panel topic-detail-body">
          <h3>목차</h3>
          <ol className="topic-outline">
            {selected.chapters.map(title => <li key={title}>{title}</li>)}
          </ol>
          <button type="button" className="button button-gold topic-start" disabled={busy} onClick={start}>이 주제 풀이 받기</button>
        </div>
      </>}
    </dialog>
  </section>;
}
