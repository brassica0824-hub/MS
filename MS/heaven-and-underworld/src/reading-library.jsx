import React, { useEffect, useRef, useState } from 'react';
import { topicGroups, topics } from '../shared/catalog.mjs';
import { showTopics } from '../server/show-content.mjs';
import { Icon } from './salon-icons.jsx';

const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/g, '');
const openingPoem = [
  '오늘도 여기까지 오느라 수고 많았어.',
  '말하지 못한 순간에도 참 애썼지.',
  '오늘의 무게는 잠시 내려놓아도 돼.',
  '버텨 온 너에게, 참 고생 많았어.'
];
const groups = topicGroups.map(group => ({
  ...group,
  topics: group.topics.map(topic => {
    const chapters = showTopics[topic.id].map(({ title }) => title);
    return { ...topic, chapters, searchText: normalize([topic.label, topic.prompt, ...chapters].join(' ')) };
  })
}));

export function TopicArt({ topic, className, showHosts = false, lazy = false, onLoad }) {
  return <img className={`topic-art ${className}`} alt="" decoding="async"
    fetchPriority={showHosts ? 'high' : 'auto'}
    src={showHosts ? '/characters/hero.webp' : `/characters/topics/${topic}.webp`}
    width={showHosts ? 1536 : 512} height={showHosts ? 1024 : 336}
    data-portrait={showHosts || undefined} loading={lazy ? 'lazy' : undefined} onLoad={onLoad} />;
}

function FeaturedReading({ busy, playPoem, onStart, children }) {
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

  return <section className="featured-reading story-cover" ref={cover} aria-labelledby={children ? undefined : 'featured-title'}
    data-entry={children ? 'form' : 'poem'}
    data-art-loaded={artLoaded || undefined} data-poem-playing={playPoem || undefined}>
    <TopicArt className="featured-art" showHosts onLoad={() => setArtLoaded(true)} />
    <div className="moon-dust" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
    {children || <div className="featured-copy">
      <h1 id="featured-title">너의 사주를<br />{' '}파헤쳐 주마<span aria-hidden="true" className="seal">天命</span></h1>
      <section className="story-poem" aria-label="하루를 마치는 시" onAnimationEnd={finishPoem}>
        {openingPoem.map(line => <p key={line}>{line}</p>)}
      </section>
      <button type="button" className="button featured-action" disabled={busy} onClick={openBirth}>
        사주 입력하기 <Icon name="arrow" size={22} />
      </button>
    </div>}
  </section>;
}

export function ReadingLibrary({ hidden, busy, session, error, playPoem, onStart, onTopic, onResume, libraryRef, children }) {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const details = useRef(null);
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
    libraryRef.current?.scrollIntoView({ block: 'start' });
  }

  function showTopic(id) {
    const group = groups.find(item => item.topics.some(topic => topic.id === id));
    setSelected(group.topics.find(topic => topic.id === id));
  }

  function start() {
    details.current.close();
    onTopic(selected.id);
  }

  return <section className="reading-library" aria-label="상담 주제" hidden={hidden}>
    <FeaturedReading busy={busy} playPoem={playPoem && !hidden && !selected && !session} onStart={onStart}>
      {children}
    </FeaturedReading>

    {session && <div className="guide-strip">
      <button type="button" className="guide-resume" onClick={onResume} disabled={busy}>
        사주 풀이 이어가기 <span aria-hidden="true">· {topics[session.topic].label}</span>
      </button>
    </div>}
    {error && <p className="hero-error" role="alert">{error}</p>}

    <div ref={libraryRef} tabIndex={-1} id="reading-library" className="library-listing">
      <div className="library-heading">
        <h2>주제별 운세</h2>
        <div className="library-search">
          <Icon name="search" size={19} />
          <label className="sr-only" htmlFor="library-search">상담 주제 검색</label>
          <input type="search" id="library-search" value={search} onChange={event => setSearch(event.target.value)}
            placeholder="주제 검색" autoComplete="off" />
        </div>
      </div>
      <div className="library-toolbar">
        <div className="library-filters" role="group" aria-label="상담 주제 분류">
          <button type="button" aria-pressed={category === 'all'} onClick={() => pickCategory('all')}>전체</button>
          {groups.map(group => <button key={group.id} type="button" aria-pressed={category === group.id}
            onClick={() => pickCategory(group.id)}>{group.label}</button>)}
        </div>
      </div>
      <div className="library-results">
        {matches.map(group => <div className="library-group" key={group.id}>
          {category === 'all' && group.id !== 'overview' && <h3>{group.label}</h3>}
          <ul className="library-grid">
            {group.topics.map(topic => <li key={topic.id}>
              <button className="topic-card" type="button" disabled={busy} onClick={() => showTopic(topic.id)} aria-haspopup="dialog">
                <TopicArt className="topic-card-art" topic={topic.id} lazy />
                <span className="topic-card-text">
                  <strong>{topic.label}</strong>
                  <span className="topic-arrow" aria-hidden="true"><Icon name="arrow" size={18} /></span>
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
          <form method="dialog"><button className="text-link" aria-label="닫기"><Icon name="close" /></button></form>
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
