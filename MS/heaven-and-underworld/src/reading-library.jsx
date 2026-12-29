import React, { useEffect, useRef, useState } from 'react';
import { topicGroups, topics } from '../shared/catalog.mjs';
import { showTopics } from '../server/show-content.mjs';

const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/g, '');
const openingPoem = [
  '오늘도 괜찮다는 말이 먼저 나왔지.',
  '그 말은 종일 네 주머니에서 닳았다.',
  '집에 와 젖은 소매를 걷어 올리거라.',
  '물 한 잔에도 돌아올 자리는 있으니.',
  '겨우 건넌 하루를 가볍게 여기지 마라.',
  '버틴 날에는 버틴 만큼의 빛이 남는다.',
  '내일의 짐은 문밖에 잠시 내려두고,',
  '오늘의 너를 먼저 들여보내거라.'
];
const groups = topicGroups.map(group => ({
  ...group,
  topics: group.topics.map(topic => {
    const chapters = showTopics[topic.id].map(({ title }) => title);
    return { ...topic, chapters, searchText: normalize([topic.label, topic.prompt, ...chapters].join(' ')) };
  })
}));

function TopicArt({ topic, className, showHosts = false, lazy = false, onLoad }) {
  return <img className={`topic-art ${className}`} alt="" decoding="async"
    src={showHosts ? '/characters/hero.webp' : `/characters/topics/${topic}.webp`}
    width={showHosts ? 1536 : 512} height={showHosts ? 1024 : 336}
    data-portrait={showHosts || undefined} loading={lazy ? 'lazy' : undefined} onLoad={onLoad} />;
}

function FeaturedReading({ busy, playPoem, onStart }) {
  const [artLoaded, setArtLoaded] = useState(false);
  const cover = useRef(null);

  function openBirth() {
    onStart('life');
  }

  function finishPoem(event) {
    if (event.animationName !== 'story-poem-last' || document.hidden || busy) return;
    const frame = cover.current.getBoundingClientRect();
    const visibleHeight = Math.min(frame.bottom, window.innerHeight) - Math.max(frame.top, 0);
    const focused = document.activeElement;
    if (visibleHeight < Math.min(frame.height, window.innerHeight) * .68) return;
    if (focused !== document.body && !cover.current.contains(focused)) return;
    openBirth();
  }

  return <section className="featured-reading story-cover" ref={cover} aria-labelledby="featured-title"
    data-art-loaded={artLoaded || undefined} data-poem-playing={playPoem || undefined}>
    <TopicArt className="featured-art" showHosts onLoad={() => setArtLoaded(true)} />
    <div className="featured-copy">
      <h1 className="sr-only" id="featured-title">너에 사주를 파헤져 주마</h1>
      <section className="story-poem" aria-label="하루를 마치는 시" onAnimationEnd={finishPoem}>
        {openingPoem.map(line => <p key={line}>{line}</p>)}
      </section>
      <button type="button" className="button featured-action" disabled={busy} onClick={openBirth}>
        사주 입력하기 <span aria-hidden="true">→</span>
      </button>
    </div>
  </section>;
}

export function ReadingLibrary({ hidden, busy, session, error, playPoem, onStart, onTopic, onResume }) {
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
    setSelected(group.topics.find(topic => topic.id === id));
  }

  function start() {
    details.current.close();
    onTopic(selected.id);
  }

  return <section className="reading-library" aria-labelledby="library-title" hidden={hidden}>
    <FeaturedReading busy={busy} playPoem={playPoem && !hidden && !selected && !session} onStart={onStart} />

    {session && <div className="guide-strip">
      <button type="button" className="guide-resume" onClick={onResume} disabled={busy}>
        사주 풀이 이어가기 <span aria-hidden="true">· {topics[session.topic].label}</span>
      </button>
    </div>}
    {error && <p className="hero-error" role="alert">{error}</p>}

    <div className="library-toolbar">
      <div className="library-filters" role="group" aria-label="상담 주제 분류">
        <button type="button" aria-pressed={category === 'all'} onClick={() => pickCategory('all')}>전체</button>
        {groups.map(group => <button key={group.id} type="button" aria-pressed={category === group.id}
          onClick={() => pickCategory(group.id)}>{group.label}</button>)}
      </div>
    </div>
    <div ref={listing} id="reading-library" className="library-listing">
      <h2 id="library-title" className="sr-only">상담 주제</h2>
      <div className="library-search">
        <label className="sr-only" htmlFor="library-search">상담 주제 검색</label>
        <input type="search" id="library-search" value={search} onChange={event => setSearch(event.target.value)}
          placeholder="주제 검색" autoComplete="off" />
      </div>
      <div className="library-results">
        {matches.map(group => <div className="library-group" key={group.id}>
          {category === 'all' && group.id !== 'overview' && <h3>{group.label}</h3>}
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
