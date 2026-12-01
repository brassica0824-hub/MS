import './style.css';
import {
  ELEMENTS, ELEMENT_INFO, annualFortune, calculateProfile, dailyFortune,
  koreanDate, pad, readingFor, shiftDate, todayInSeoul,
} from './calendar.js';
import { fortuneCalendar } from './reminders.js';
import { mountFortuneChat } from './fortune-chat.js';
import { mountCompatibility } from './compatibility.js';
import { dailyRecommendations } from './daily-recommendations.js';
import { readingForCycle, themesForVerse } from './fortune-readings.js';
import { loadOwnProfile, loadProfiles, newProfileId, removeProfile, storeProfile } from './profiles.js';

import calendarIcon from 'lucide-static/icons/calendar-days.svg?raw';
import gridIcon from 'lucide-static/icons/layout-grid.svg?raw';
import sparklesIcon from 'lucide-static/icons/sparkles.svg?raw';
import rightIcon from 'lucide-static/icons/arrow-right.svg?raw';
import barsIcon from 'lucide-static/icons/chart-no-axes-column.svg?raw';
import sunIcon from 'lucide-static/icons/sun.svg?raw';
import previousIcon from 'lucide-static/icons/chevron-left.svg?raw';
import nextIcon from 'lucide-static/icons/chevron-right.svg?raw';
import bookIcon from 'lucide-static/icons/book-open.svg?raw';
import routeIcon from 'lucide-static/icons/route.svg?raw';
import scrollIcon from 'lucide-static/icons/scroll-text.svg?raw';
import bagIcon from 'lucide-static/icons/briefcase-business.svg?raw';
import coinIcon from 'lucide-static/icons/coins.svg?raw';
import signpostIcon from 'lucide-static/icons/signpost.svg?raw';
import heartIcon from 'lucide-static/icons/heart.svg?raw';
import relationshipsIcon from 'lucide-static/icons/users-round.svg?raw';
import leafIcon from 'lucide-static/icons/leaf.svg?raw';
import plusIcon from 'lucide-static/icons/plus.svg?raw';
import userIcon from 'lucide-static/icons/circle-user-round.svg?raw';
import downloadIcon from 'lucide-static/icons/download.svg?raw';
import messageIcon from 'lucide-static/icons/message-circle.svg?raw';
import closeIcon from 'lucide-static/icons/x.svg?raw';
import applicationIcon from 'lucide-static/icons/file-text.svg?raw';
import foodIcon from 'lucide-static/icons/utensils.svg?raw';

const icons = {
  'calendar-days': calendarIcon, 'layout-grid': gridIcon, sparkles: sparklesIcon,
  'arrow-right': rightIcon, 'chart-no-axes-column': barsIcon, sun: sunIcon,
  'chevron-left': previousIcon, 'chevron-right': nextIcon, 'book-open': bookIcon,
  route: routeIcon, 'scroll-text': scrollIcon, plus: plusIcon, 'circle-user-round': userIcon, download: downloadIcon,
  'message-circle': messageIcon, x: closeIcon, heart: heartIcon,
};
const dailyIcons = {
  wealth: coinIcon, work: bagIcon, 'job-change': signpostIcon,
  love: heartIcon, relationships: relationshipsIcon, wellness: leafIcon,
};

const $ = (selector) => document.querySelector(selector);
const form = $('#birth-form');
const fields = form.elements;
const errorLine = $('.form-error');
const fortuneDate = $('#fortune-date');
const fortuneYear = $('#fortune-year');
const profileSelect = $('#profile-select');
const profileStatus = $('#profile-status');
const defaultProfileStatus = profileStatus.textContent;
const profileName = fields.profileName;
const profiles = loadProfiles();
const self = 'self';
let ownProfile;
let ownProfileIsExample;
let activeProfileId = self;
let addingProfile = false;
let today = todayInSeoul();
let selectedDate = today;
let chart;
let activeScreen;

for (const element of document.querySelectorAll('[data-icon]')) {
  element.innerHTML = icons[element.dataset.icon];
}

const demo = { year: 1996, month: 5, day: 24, hour: 9, minute: 30, calendar: 'solar', gender: 'male' };
function localProfile() {
  try {
    const value = JSON.parse(import.meta.env.VITE_LOCAL_PROFILE ?? 'null');
    if (value) {
      calculateProfile(value);
      return value;
    }
  } catch {
    // A missing or malformed local configuration falls back to the example.
  }
  return null;
}

function populateForm(profile) {
  fields.calendar.value = profile.calendar;
  fields.gender.value = profile.gender;
  fields.year.value = profile.year;
  fields.month.value = profile.month;
  fields.day.value = profile.day;
  fields.hour.value = pad(profile.hour);
  fields.minute.value = pad(profile.minute);
  fields.leap.checked = Boolean(profile.leap);
  $('#leap-wrap').hidden = profile.calendar !== 'lunar';
}

function renderProfileControls() {
  const options = [new Option(ownProfileIsExample ? '예시 사주' : '내 사주', self)];
  for (const [id, { name }] of profiles) {
    options.push(new Option(name, id));
  }
  if (addingProfile) {
    const draft = new Option('새 인물', '');
    draft.disabled = true;
    options.push(draft);
  }
  profileSelect.replaceChildren(...options);
  profileSelect.value = addingProfile ? '' : activeProfileId;
  const isOtherPerson = addingProfile || activeProfileId !== self;
  $('#profile-name-wrap').hidden = !isOtherPerson;
  profileName.disabled = !isOtherPerson;
  profileName.required = isOtherPerson;
  $('#add-profile').disabled = addingProfile;
  $('#cancel-profile').hidden = !addingProfile;
  $('#delete-profile').hidden = addingProfile || activeProfileId === self;
  $('#profile-submit-label').textContent = isOtherPerson ? '저장하고 만세력 보기' : '내 만세력 보기';
}

function activateProfile(id) {
  const entry = profiles.get(id);
  activeProfileId = id;
  addingProfile = false;
  chart = calculateProfile(entry?.birth ?? ownProfile);
  populateForm(chart.profile);
  profileName.value = entry?.name ?? '';
  errorLine.hidden = true;
  profileStatus.textContent = entry && !entry.stored ? '이 프로필은 현재 탭에서만 유지됩니다.' : defaultProfileStatus;
  renderProfileControls();
  render();
}

const pillarLabels = { hour: ['시주', '時柱'], day: ['일주', '日柱'], month: ['월주', '月柱'], year: ['년주', '年柱'] };

function renderPillars() {
  const { profile, solar, lunar, pillars } = chart;
  const name = profiles.get(activeProfileId)?.name;
  $('#pillars-title').textContent = name ? `${name}의 사주팔자` : ownProfileIsExample ? '예시 사주팔자' : '나의 사주팔자';
  $('#profile-line').textContent = `양력 ${koreanDate(solar)} ${pad(profile.hour)}:${pad(profile.minute)} · ${profile.gender === 'male' ? '남성' : '여성'}`;
  $('#lunar-line').innerHTML = `<span aria-hidden="true">☾</span> 음력 ${lunar.year}년 ${lunar.isLeapMonth ? '윤' : ''}${lunar.month}월 ${lunar.day}일`;
  $('#pillar-grid').innerHTML = pillars.map((pillar) => {
    const [label, hanja] = pillarLabels[pillar.key];
    const primary = pillar.key === 'day';
    return `
      <article class="pillar ${primary ? 'pillar-primary' : ''}">
        <div class="pillar-label">${label} <span>${hanja}</span></div>
        <div class="pillar-character ${ELEMENT_INFO[pillar.stem].className}">
          <strong>${pillar.hanja[0]}</strong><small>${pillar.names[0]} · ${pillar.stem}</small>
        </div>
        <div class="pillar-character ${ELEMENT_INFO[pillar.branch].className}">
          <strong>${pillar.hanja[1]}</strong><small>${pillar.names[1]} · ${pillar.branch}</small>
        </div>
        <div class="pillar-caption">${primary ? '일주' : pillar.tenGods.stem}</div>
      </article>`;
  }).join('');

  $('#element-grid').innerHTML = ELEMENTS.map((element) => {
    const info = ELEMENT_INFO[element];
    const count = chart.elementCounts[element];
    return `
      <div class="element ${info.className}">
        <div><span class="element-dot" aria-hidden="true"></span> ${element} <small>${info.hanja}</small><strong>${count}</strong></div>
        <meter min="0" max="8" value="${count}" aria-label="${element} ${count}개"></meter>
      </div>`;
  }).join('');
}

function renderReading() {
  const reading = readingFor(chart);
  const day = chart.dayPillar;
  $('#reading-content').innerHTML = `
    <div class="reading-grid">
      <article class="reading-main">
        <span class="outline-label">${day.hanja} · ${day.names} 일주</span>
        <h3>${reading.title}</h3>
        <p>${reading.description}</p>
      </article>
      <div class="reading-notes">
        <article><h3>오행 구성</h3><p>${reading.balance}</p></article>
        <article><h3>일과 사회적 역할</h3><p>${reading.work}</p></article>
      </div>
    </div>`;
}

function renderLuck() {
  const { luck, cycles } = chart;
  $('#luck-direction').textContent = luck.forward ? '순행' : '역행';
  $('#luck-description').textContent = `대운수 ${luck.startAge} · 출생 ${luck.startYears}년 ${luck.startMonths}개월 ${luck.startDays}일 후 시작`;
  const active = cycles.find((cycle) => cycle.start <= today && today < cycle.end);
  if (active) {
    const reading = readingForCycle(chart, active);
    $('#current-luck').innerHTML = `
      <section class="panel reading-overview" aria-labelledby="current-luck-title">
        <h2 id="current-luck-title">현재 대운 · ${active.korean} <small>${active.hanja}</small></h2>
        <p class="reading-lead">${reading.title}</p>
        <p>${reading.direction}</p>
      </section>`;
  } else {
    const status = today < cycles[0].start ? `첫 대운이 ${cycles[0].start}에 시작하느니라.` : '지금은 아래에 계산한 10회 대운의 범위를 지났느니라.';
    $('#current-luck').innerHTML = `<p class="panel reading-status">${status}</p>`;
  }
  $('#luck-content').innerHTML = cycles.map((cycle) => {
    const reading = readingForCycle(chart, cycle);
    const end = shiftDate(cycle.end, -1);
    const sections = reading.sections.map(([label, text]) => `<div><dt>${label}</dt><dd>${text}</dd></div>`).join('');
    return `
      <details name="luck-cycle" class="reading-disclosure${cycle === active ? ' current-cycle' : ''}">
        <summary>
          <span class="disclosure-title"><strong>${cycle.korean} <small>${cycle.hanja}</small></strong><span>${cycle.age}세 시작</span>${cycle === active ? '<span class="current-label">진행 중</span>' : ''}</span>
          <span class="disclosure-subtitle"><time datetime="${cycle.start}">${cycle.start}</time> ~ <time datetime="${end}">${end}</time> · ${cycle.stem}/${cycle.branch}</span>
          <span class="disclosure-arrow" aria-hidden="true">${nextIcon}</span>
        </summary>
        <div class="disclosure-body">
          <h3>${reading.title}</h3>
          <p>${reading.direction}</p>
          <p class="reading-basis">${reading.basis}</p>
          <dl class="reading-points">${sections}</dl>
        </div>
      </details>`;
  }).join('');
}

const displayDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' });

function renderDaily() {
  const fortune = dailyFortune(chart, selectedDate);
  const { application, food, meeting } = dailyRecommendations(chart, fortune, fortuneDate.max);
  const dates = application.dates.map(date =>
    `<li><time datetime="${date}">${shortDate.format(new Date(`${date}T00:00:00Z`))}</time></li>`).join('');
  const heading = fortune.title === '눈에 보이는 결과를 챙기는 날'
    ? '<h2 class="daily-summary-title-two-lines"><span>눈에 보이는 결과를</span> <span>챙기는 날</span></h2>'
    : `<h2>${fortune.title}</h2>`;
  $('#daily-date-label').textContent = displayDate.format(new Date(`${selectedDate}T00:00:00Z`));
  $('#daily-title').textContent = selectedDate === today ? '오늘의 운세' : '일일 운세';
  fortuneDate.value = selectedDate;
  $('#previous-day').disabled = selectedDate <= fortuneDate.min;
  $('#next-day').disabled = selectedDate >= fortuneDate.max;
  $('#go-today').disabled = selectedDate === today;
  $('#daily-content').innerHTML = `
    <article class="daily-summary">
      <span class="outline-label">${selectedDate === today ? '오늘의 총운' : '총운'} · ${fortune.ganji}일 ${fortune.hanja}</span>
      ${heading}
      <p>${fortune.summary}</p>
    </article>
    <section class="daily-recommendations" aria-labelledby="daily-recommendations-title">
      <h2 id="daily-recommendations-title" class="daily-grid-title">${selectedDate === today ? '오늘의 추천' : '조회일 추천'}</h2>
      <div class="recommendation-grid">
        <article class="recommendation-card recommendation-application">
          <h3><span class="mini-icon" aria-hidden="true">${applicationIcon}</span>이력서 제출</h3>
          <p class="recommendation-title">${application.title}</p>
          <p>${application.description}</p>
          ${dates ? `<p class="recommendation-dates-label">조회일 포함 2주 내 추천일</p><ul class="recommendation-dates">${dates}</ul>` : ''}
        </article>
        <article class="recommendation-card recommendation-food">
          <h3><span class="mini-icon" aria-hidden="true">${foodIcon}</span>오행 음식</h3>
          <p class="recommendation-title">${food.title}</p>
          <p>${food.description}</p>
        </article>
        <article class="recommendation-card recommendation-meeting">
          <h3><span class="mini-icon" aria-hidden="true">${heartIcon}</span>연인 만남</h3>
          <p class="recommendation-title">${meeting.title}</p>
          <p>${meeting.description}</p>
        </article>
      </div>
    </section>
    <h2 class="daily-grid-title">분야별 운세</h2>
    <div class="daily-grid">${fortune.categories.map(({ key, label, description }) => `
      <article class="fortune-${key}">
        <h3><span class="mini-icon" aria-hidden="true">${dailyIcons[key]}</span>${label}</h3>
        <p>${description}</p>
      </article>`).join('')}</div>
    <details class="source-note"><summary>일진 풀이 기준</summary><p>${fortune.basis}</p></details>`;
}

function verseAdvice(themes) {
  return `<dl class="reading-points">${themes.map(({ label, meaning, advice }) =>
    `<div><dt>${label}</dt><dd><p>${meaning}</p><p>${advice}</p></dd></div>`).join('')}</dl>`;
}

function renderAnnual() {
  const year = Number(fortuneYear.value);
  const fortune = annualFortune(chart.lunar, year);
  const themes = themesForVerse(fortune.chongun, 3);
  const monthLines = Object.entries(fortune.months).map(([month, line]) => {
    const topics = themesForVerse(line);
    return `
      <details name="tojeong-month" class="reading-disclosure">
        <summary>
          <span class="disclosure-title"><strong>음력 ${month}월</strong></span>
          <span class="disclosure-subtitle">${topics.map(({ label }) => label).join(' · ')}</span>
          <span class="disclosure-arrow" aria-hidden="true">${nextIcon}</span>
        </summary>
        <div class="disclosure-body">
          ${verseAdvice(topics)}
          <figure class="verse-quote"><figcaption>전통 풀이</figcaption><blockquote>${line}</blockquote></figure>
        </div>
      </details>`;
  }).join('');
  const notes = [
    chart.lunar.isLeapMonth && '윤달 생월은 평달로 계산했습니다.',
    fortune.chart.dayClamped && '조회 연도의 음력 생월이 29일이라 말일을 적용했습니다.',
  ].filter(Boolean).join(' ');
  $('#annual-content').innerHTML = `
    <section class="panel reading-overview" aria-labelledby="year-overview-title">
      <div class="section-head reading-overview-head">
        <h2 id="year-overview-title">${year}년 총운</h2>
        <span class="outline-label">${fortune.code}괘 · ${fortune.chart.taese.ganji}년</span>
      </div>
      <p class="reading-lead">${themes.map(({ label }) => label).join(' · ')}</p>
      <details class="source-note">
        <summary>총운 자세히 보기</summary>
        ${verseAdvice(themes)}
        <figure class="verse-quote"><figcaption>전통 풀이</figcaption><blockquote>${fortune.chongun}</blockquote></figure>
      </details>
    </section>
    <section class="panel feature-panel" aria-labelledby="month-readings-title">
      <div class="section-title"><span class="section-icon" aria-hidden="true">${calendarIcon}</span><h2 id="month-readings-title">음력 월별 풀이</h2></div>
      <p class="section-subtitle">궁금한 달을 눌러라. 그달에 살필 일과 전통 풀이를 보여 주마.</p>
      <div class="reading-list month-grid">${monthLines}</div>
      <details class="source-note">
        <summary>토정비결 계산 기준과 출처</summary>
        <p>음력 출생일과 조회 연도의 전통 144괘 계산을 따릅니다. 옥황상제 풀이는 해당 괘의 주제를 일상에 비추어 읽은 것입니다.</p>
        ${notes ? `<p>${notes}</p>` : ''}
        <p>전통 문구 출처 <a href="https://github.com/molpass/mcp-tojeong" target="_blank" rel="noreferrer">mcp-tojeong 144괘 한글판</a></p>
      </details>
    </section>`;
}

function render() {
  const priorYear = Number(fortuneYear.value) || Number(today.slice(0, 4));
  const firstYear = Math.max(1900, chart.lunar.year);
  const year = Math.min(2049, Math.max(firstYear, priorYear));
  fortuneYear.replaceChildren(...Array.from({ length: 2050 - firstYear }, (_, offset) => {
    const value = firstYear + offset;
    return new Option(`${value}년`, value, false, value === year);
  }));
  $('#active-profile-name').textContent = profiles.get(activeProfileId)?.name ?? (ownProfileIsExample ? '예시 사주' : '내 사주');
  screenRenderers[activeScreen]?.();
}

form.addEventListener('change', (event) => {
  if (event.target.name === 'calendar') $('#leap-wrap').hidden = fields.calendar.value !== 'lunar';
  errorLine.hidden = true;
});

profileSelect.addEventListener('change', () => activateProfile(profileSelect.value));

$('#add-profile').addEventListener('click', () => {
  addingProfile = true;
  form.reset();
  for (const option of fields.gender) option.checked = false;
  $('#leap-wrap').hidden = true;
  errorLine.hidden = true;
  profileStatus.textContent = '이름이나 별명과 출생 정보를 입력해 주세요.';
  renderProfileControls();
  profileName.focus();
});

$('#cancel-profile').addEventListener('click', () => {
  activateProfile(activeProfileId);
  $('#add-profile').focus();
});

$('#delete-profile').addEventListener('click', () => {
  const entry = profiles.get(activeProfileId);
  if (!entry || !window.confirm(`‘${entry.name}’ 프로필을 삭제할까요?`)) return;
  if (entry.stored && !removeProfile(activeProfileId)) {
    profileStatus.textContent = '브라우저에서 프로필을 삭제하지 못했습니다.';
    return;
  }
  profiles.delete(activeProfileId);
  activateProfile(self);
  profileStatus.textContent = '프로필을 삭제했습니다.';
  profileSelect.focus();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    const isOtherPerson = addingProfile || activeProfileId !== self;
    const name = profileName.value.trim();
    if (isOtherPerson && !name) {
      profileName.focus();
      throw new RangeError('이름이나 별명을 입력해 주세요.');
    }
    const birth = {
      year: fields.year.valueAsNumber, month: fields.month.valueAsNumber, day: fields.day.valueAsNumber,
      hour: fields.hour.valueAsNumber, minute: fields.minute.valueAsNumber,
      gender: fields.gender.value, calendar: fields.calendar.value,
      leap: fields.calendar.value === 'lunar' && fields.leap.checked,
    };
    const nextChart = calculateProfile(birth);
    if (isOtherPerson) {
      const id = addingProfile ? newProfileId() : activeProfileId;
      const stored = storeProfile(id, { name, birth });
      profiles.set(id, { name, birth, stored: stored || Boolean(profiles.get(id)?.stored) });
      activeProfileId = id;
      addingProfile = false;
      profileName.value = name;
      profileStatus.textContent = stored ? '이 브라우저에 프로필을 저장했습니다.' : '저장할 수 없어 변경 사항이 현재 탭에서만 유지됩니다.';
      renderProfileControls();
    } else {
      ownProfile = birth;
      ownProfileIsExample = false;
      const stored = storeProfile(self, { birth });
      profileStatus.textContent = stored ? '내 출생 정보를 이 브라우저에 저장했습니다.' : '내 출생 정보는 현재 탭에서만 유지됩니다.';
      renderProfileControls();
    }
    chart = nextChart;
    errorLine.hidden = true;
    render();
    location.hash = '#manse';
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    errorLine.textContent = error.message;
    errorLine.hidden = false;
  }
});

fortuneYear.addEventListener('change', renderAnnual);
fortuneDate.addEventListener('change', () => {
  if (fortuneDate.value && fortuneDate.validity.valid) selectedDate = fortuneDate.value;
  renderDaily();
});
$('#previous-day').addEventListener('click', () => { selectedDate = shiftDate(selectedDate, -1); renderDaily(); });
$('#next-day').addEventListener('click', () => { selectedDate = shiftDate(selectedDate, 1); renderDaily(); });
$('#go-today').addEventListener('click', () => { selectedDate = today; renderDaily(); });

$('#download-reminders').addEventListener('click', () => {
  const name = profiles.get(activeProfileId)?.name;
  const options = name ? { profileId: activeProfileId, name } : {};
  const file = new Blob([fortuneCalendar(chart, options)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const download = document.createElement('a');
  download.href = url;
  download.download = name ? `sajuon-daily-${activeProfileId.slice(0, 8)}.ics` : 'sajuon-daily.ics';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

function refreshDate() {
  const newDate = todayInSeoul();
  if (today === newDate) return;
  if (selectedDate === today) selectedDate = newDate;
  const previousYear = today.slice(0, 4);
  today = newDate;
  if (fortuneYear.value === previousYear && Number(today.slice(0, 4)) <= 2049) {
    fortuneYear.value = today.slice(0, 4);
    if (activeScreen === 'tojeong') renderAnnual();
  }
  if (activeScreen === 'daily') renderDaily();
  if (activeScreen === 'daewoon') renderLuck();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDate(); });
window.addEventListener('focus', refreshDate);
setInterval(refreshDate, 15000);

const screens = [...document.querySelectorAll('[data-screen]')];
const screenLinks = [...document.querySelectorAll('.app-nav a, .header-profile')];

function showScreen(event) {
  const screen = screens.find(({ id }) => `#${id}` === location.hash) ?? $('#daily');
  activeScreen = screen.id;
  screenRenderers[activeScreen]?.();
  for (const item of screens) item.hidden = item !== screen;
  for (const link of screenLinks) {
    const current = link.hash === `#${screen.id}`;
    const parent = screen.id === 'compatibility' && link.hash === '#manse';
    link.classList.toggle('active', current || parent);
    if (current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (event) {
    const heading = screen.querySelector('h1');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}
window.addEventListener('hashchange', showScreen);

const storedOwnProfile = loadOwnProfile() ?? localProfile();
ownProfile = storedOwnProfile ?? demo;
ownProfileIsExample = !storedOwnProfile;
const refreshCompatibility = mountCompatibility(() => ({
  activeId: activeProfileId,
  profiles: new Map([[self, { name: ownProfileIsExample ? '예시 사주' : '내 사주', birth: ownProfile }], ...profiles]),
}));
const screenRenderers = {
  daily: renderDaily,
  manse() {
    renderPillars();
    renderReading();
  },
  daewoon: renderLuck,
  tojeong: renderAnnual,
  compatibility: refreshCompatibility,
};
activateProfile(self);
showScreen();
mountFortuneChat(() => ({
  chart, date: selectedDate, year: Number(fortuneYear.value),
  profileName: $('#active-profile-name').textContent,
}));

if (import.meta.env.MODE === 'app' && window.isSecureContext && 'serviceWorker' in navigator) {
  const installButton = $('#install-app');
  let installPrompt;
  const standalone = matchMedia('(display-mode: standalone)');
  const isInstalled = () => standalone.matches || navigator.standalone === true;
  installButton.hidden = isInstalled();
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = isInstalled();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
  });
  standalone.addEventListener('change', () => { installButton.hidden = isInstalled(); });
  installButton.addEventListener('click', async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      await prompt.prompt();
      return;
    }
    const isAppleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    $('#install-instructions').textContent = isAppleMobile
      ? 'Safari의 공유 메뉴에서 홈 화면에 추가를 선택하세요.'
      : '브라우저 메뉴에서 앱 설치 또는 홈 화면에 추가를 선택하세요.';
    $('#install-guide').showModal();
  });
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('오프라인 앱을 준비하지 못했습니다.', error);
  });
}
