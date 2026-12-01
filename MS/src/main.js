import './style.css';
import {
  ELEMENTS, ELEMENT_INFO, annualFortune, calculateProfile, dailyFortune,
  koreanDate, pad, readingFor, shiftDate, todayInSeoul,
} from './calendar.js';
import { fortuneCalendar } from './reminders.js';

import calendarIcon from 'lucide-static/icons/calendar-days.svg?raw';
import gridIcon from 'lucide-static/icons/layout-grid.svg?raw';
import clockIcon from 'lucide-static/icons/clock.svg?raw';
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
import heartIcon from 'lucide-static/icons/heart.svg?raw';
import leafIcon from 'lucide-static/icons/leaf.svg?raw';

const icons = {
  'calendar-days': calendarIcon, 'layout-grid': gridIcon, clock: clockIcon, sparkles: sparklesIcon,
  'arrow-right': rightIcon, 'chart-no-axes-column': barsIcon, sun: sunIcon,
  'chevron-left': previousIcon, 'chevron-right': nextIcon, 'book-open': bookIcon,
  route: routeIcon, 'scroll-text': scrollIcon,
};

const $ = (selector) => document.querySelector(selector);
const form = $('#birth-form');
const fields = form.elements;
const errorLine = $('.form-error');
const fortuneDate = $('#fortune-date');
const fortuneYear = $('#fortune-year');
let today = todayInSeoul();
let selectedDate = today;
let chart;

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
  return demo;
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

const pillarLabels = { hour: ['시주', '時柱'], day: ['일주', '日柱'], month: ['월주', '月柱'], year: ['년주', '年柱'] };

function renderPillars() {
  const { profile, solar, lunar, pillars } = chart;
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
        <div class="pillar-caption">${primary ? '나의 일주' : pillar.tenGods.stem}</div>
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
        <article><h3>나의 오행</h3><p>${reading.balance}</p></article>
        <article><h3>일과 사회적 역할</h3><p>${reading.work}</p></article>
      </div>
    </div>`;
}

function renderLuck() {
  const luck = chart.luck;
  $('#luck-direction').textContent = luck.forward ? '순행' : '역행';
  $('#luck-description').textContent = `대운수 ${luck.startAge} · 출생 ${luck.startYears}년 ${luck.startMonths}개월 ${luck.startDays}일 후 시작`;
  const active = chart.cycles.find((cycle) => cycle.start <= today && today < cycle.end);
  const current = active
    ? `<div class="active-luck"><span class="outline-label">현재 대운</span><strong>${active.korean} ${active.hanja}</strong><span>${ELEMENT_INFO[active.stem].theme} · ${ELEMENT_INFO[active.branch].theme}</span></div>`
    : '';
  const rows = chart.cycles.map((cycle) => `
      <tr class="${cycle === active ? 'current-cycle' : ''}">
        <th scope="row">${cycle.age}세${cycle === active ? '<span class="current-dot" aria-label="현재 대운">●</span>' : ''}</th>
        <td><strong>${cycle.korean}</strong> <span class="muted">${cycle.hanja}</span></td>
        <td>${cycle.start} ~ ${shiftDate(cycle.end, -1)}</td>
        <td>${cycle.stem} · ${cycle.branch}</td>
      </tr>`).join('');
  $('#luck-content').innerHTML = `${current}
    <div class="table-wrap"><table>
      <thead><tr><th scope="col">시작 나이</th><th scope="col">대운 간지</th><th scope="col">기간 (양력)</th><th scope="col">오행</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

function renderDaily() {
  const fortune = dailyFortune(chart, selectedDate);
  const sections = [
    [bagIcon, '일·학업운', fortune.work],
    [coinIcon, '금전운', fortune.money],
    [heartIcon, '관계·애정운', fortune.relationships],
    [leafIcon, '건강·생활운', fortune.wellness],
  ];
  fortuneDate.value = selectedDate;
  $('#previous-day').disabled = selectedDate <= fortuneDate.min;
  $('#next-day').disabled = selectedDate >= fortuneDate.max;
  $('#go-today').disabled = selectedDate === today;
  $('#daily-content').innerHTML = `
    <article class="daily-summary">
      <span class="outline-label">${selectedDate === today ? '오늘의 총운' : '총운'} · ${fortune.ganji}일 ${fortune.hanja}</span>
      <h3>${fortune.title}</h3>
      <p>${fortune.summary}</p>
    </article>
    <div class="daily-grid">${sections.map(([icon, title, description]) => `
      <article><h3><span class="mini-icon" aria-hidden="true">${icon}</span>${title}</h3><p>${description}</p></article>`).join('')}</div>`;
}

function renderAnnual() {
  const year = Number(fortuneYear.value);
  const fortune = annualFortune(chart.lunar, year);
  const monthLines = Object.entries(fortune.months).map(([month, line]) => `
    <details><summary>음력 ${month}월</summary><p>${line}</p></details>`).join('');
  const notes = [
    chart.lunar.isLeapMonth && '윤달 생월은 평달로 계산했습니다.',
    fortune.chart.dayClamped && '조회 연도의 음력 생월이 29일이라 말일을 적용했습니다.',
  ].filter(Boolean).join(' ');
  $('#annual-content').innerHTML = `
    <article class="annual-summary">
      <span class="outline-label">${fortune.code}괘 · ${fortune.chart.taese.ganji}년</span>
      <h3>${year}년 총운</h3><p>${fortune.chongun}</p>
    </article>
    ${notes ? `<p class="section-note">${notes}</p>` : ''}
    <div class="month-grid">${monthLines}</div>
    <p class="section-note">전통 운세 문구는 <a href="https://github.com/molpass/mcp-tojeong" target="_blank" rel="noreferrer">mcp-tojeong</a>의 144괘 한글판을 사용합니다.</p>`;
}

function render() {
  const priorYear = Number(fortuneYear.value) || Number(today.slice(0, 4));
  const firstYear = Math.max(1900, chart.lunar.year);
  const year = Math.min(2049, Math.max(firstYear, priorYear));
  fortuneYear.replaceChildren(...Array.from({ length: 2050 - firstYear }, (_, offset) => {
    const value = firstYear + offset;
    return new Option(`${value}년`, value, false, value === year);
  }));
  renderPillars();
  renderDaily();
  renderReading();
  renderLuck();
  renderAnnual();
}

form.addEventListener('change', (event) => {
  if (event.target.name === 'calendar') $('#leap-wrap').hidden = fields.calendar.value !== 'lunar';
  errorLine.hidden = true;
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    chart = calculateProfile({
      year: fields.year.valueAsNumber, month: fields.month.valueAsNumber, day: fields.day.valueAsNumber,
      hour: fields.hour.valueAsNumber, minute: fields.minute.valueAsNumber,
      gender: fields.gender.value, calendar: fields.calendar.value, leap: fields.leap.checked,
    });
    errorLine.hidden = true;
    render();
    if (matchMedia('(max-width: 760px)').matches) $('#pillars-title').scrollIntoView({ block: 'start' });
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
  const file = new Blob([fortuneCalendar(chart)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const download = document.createElement('a');
  download.href = url;
  download.download = 'sajuon-daily.ics';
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
    renderAnnual();
  }
  renderDaily();
  renderLuck();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDate(); });
window.addEventListener('focus', refreshDate);
setInterval(refreshDate, 15000);

const navLinks = [...document.querySelectorAll('nav a')];
function updateNav() {
  const current = navLinks.find((link) => link.hash === location.hash) ?? navLinks[0];
  for (const link of navLinks) {
    link.classList.toggle('active', link === current);
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', updateNav);
updateNav();

const profile = localProfile();
populateForm(profile);
chart = calculateProfile(profile);
render();
