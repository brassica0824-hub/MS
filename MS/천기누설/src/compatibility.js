import { calculateProfile, ELEMENTS, ELEMENT_INFO } from './calendar.js';

const stemUnions = ['갑기', '을경', '병신', '정임', '무계'];
const branchUnions = ['자축', '인해', '묘술', '진유', '사신', '오미'];
const branchClashes = ['자오', '축미', '인신', '묘유', '진술', '사해'];
const findPair = (pairs, first, second) => pairs.find(pair => pair === first + second || pair === second + first);

function compareStems(first, second) {
  const union = findPair(stemUnions, first.names[0], second.names[0]);
  const combination = union ? `${union}합` : '';
  const gap = (ELEMENTS.indexOf(second.stem) - ELEMENTS.indexOf(first.stem) + ELEMENTS.length) % ELEMENTS.length;

  if (gap === 0) {
    return {
      label: '같은 오행', direction: `두 사람 모두 ${first.stem}`, combination,
      strength: '일간의 오행이 같아 비슷한 방식으로 에너지를 쓰는지 살펴볼 수 있어요. 둘 다 편하다고 느끼는 일의 속도나 대화 방식부터 찾아보세요.',
    };
  }

  const isSupporting = gap === 1 || gap === 4;
  const [from, to] = gap <= 2 ? [first.stem, second.stem] : [second.stem, first.stem];
  if (isSupporting) {
    return {
      label: '상생', direction: `${from} → ${to}`, combination,
      strength: `${from}의 기운이 ${to}를 돕는 관계로 읽어요. 함께할 일에서 각자가 자연스럽게 맡게 되는 역할과 상대에게 고마웠던 지원을 짚어 보세요.`,
    };
  }

  return {
    label: '상극', direction: `${from} → ${to}`, combination,
    strength: `${from}이 ${to}를 조절하는 관계로 읽어요. 둘의 기준이 다를 때 한 사람이 살핀 부분을 다른 사람이 보완할 수 있는지 생각해 보세요.`,
  };
}

function compareBranches(first, second) {
  const branches = `${first.names[1]} · ${second.names[1]}`;
  if (findPair(branchUnions, first.names[1], second.names[1])) {
    return {
      label: '육합', branches,
      adjustment: '일지 육합은 익숙함을 느끼는 조합으로 해석해요. 편안한 관계에서도 혼자 필요한 시간과 함께 보내고 싶은 시간을 서로 말해 보세요.',
    };
  }
  if (findPair(branchClashes, first.names[1], second.names[1])) {
    return {
      label: '육충', branches,
      adjustment: '일지 육충은 생활 속도나 변화에 반응하는 방식의 차이를 살피는 단서예요. 일정이 바뀌거나 의견이 갈릴 때 서로 어떻게 알려 줄지 정해 보세요.',
    };
  }
  if (first.names[1] === second.names[1]) {
    return {
      label: '같은 일지', branches,
      adjustment: '일지가 같아 비슷한 생활 리듬을 느낄 수 있어요. 같은 방식이 익숙해도 쉬는 시간이나 연락 빈도처럼 각자 원하는 점은 따로 확인해 보세요.',
    };
  }
  return {
    label: '서로 다른 일지', branches,
    adjustment: '각자가 편안해하는 일상의 방식부터 살펴보세요. 연락 빈도, 약속 시간, 혼자 쉬는 시간 중 하나를 골라 서로의 기준을 이야기해 보세요.',
  };
}

export function compatibilityFor(first, second) {
  return {
    stem: compareStems(first.dayPillar, second.dayPillar),
    branch: compareBranches(first.dayPillar, second.dayPillar),
    elements: ELEMENTS.map((element) => ({
      element,
      hanja: ELEMENT_INFO[element].hanja,
      first: first.elementCounts[element],
      second: second.elementCounts[element],
    })),
  };
}

export function mountCompatibility(getProfiles) {
  const firstSelect = document.querySelector('#compatibility-first');
  const secondSelect = document.querySelector('#compatibility-second');
  const status = document.querySelector('#compatibility-status');
  const result = document.querySelector('#compatibility-result');
  let profiles;

  function render() {
    const first = profiles.get(firstSelect.value);
    const second = profiles.get(secondSelect.value);
    const same = firstSelect.value === secondSelect.value;
    result.hidden = !first || !second || same;
    if (result.hidden) {
      status.textContent = profiles.size < 2 ? '궁합을 보려면 인물을 한 명 더 추가하세요.'
        : same ? '서로 다른 두 인물을 선택하세요.' : '비교할 두 인물을 선택하세요.';
      return;
    }

    status.textContent = '';
    const firstChart = calculateProfile(first.birth);
    const secondChart = calculateProfile(second.birth);
    const { stem, branch, elements } = compatibilityFor(firstChart, secondChart);
    const person = ({ dayPillar }, side) => `
      <div class="compatibility-person compatibility-${side}">
        <span class="compatibility-name"></span>
        <strong>${dayPillar.hanja}</strong>
        <span>${dayPillar.names} 일주 · ${dayPillar.stem}</span>
      </div>`;
    const meters = elements.map(({ element, hanja, first, second }) => `
      <div class="compatibility-element-row">
        <span>${element} <small>${hanja}</small></span>
        <div class="compatibility-count compatibility-first">
          <meter min="0" max="8" value="${first}" aria-label="첫 번째 인물의 ${element}, 8개 중 ${first}개"></meter><span>${first}</span>
        </div>
        <div class="compatibility-count compatibility-second">
          <meter min="0" max="8" value="${second}" aria-label="두 번째 인물의 ${element}, 8개 중 ${second}개"></meter><span>${second}</span>
        </div>
      </div>`).join('');
    result.innerHTML = `
      <section class="panel feature-panel" aria-labelledby="compatibility-relations-title">
        <h2 id="compatibility-relations-title">일주로 보는 궁합</h2>
        <div class="compatibility-pair">${person(firstChart, 'first')}${person(secondChart, 'second')}</div>
        <dl class="compatibility-relations">
          <div><dt>일간 관계</dt><dd><strong>${stem.label}</strong> · ${stem.direction}${stem.combination ? ` · 천간합 ${stem.combination}` : ''}</dd></div>
          <div><dt>일지 관계</dt><dd><strong>${branch.label}</strong> · ${branch.branches}</dd></div>
        </dl>
        <div class="compatibility-notes">
          <article><h3>잘 맞는 점</h3><p>${stem.strength}</p></article>
          <article><h3>맞춰 볼 점</h3><p>${branch.adjustment}</p></article>
        </div>
      </section>
      <section class="panel feature-panel" aria-labelledby="compatibility-elements-title">
        <div class="section-head">
          <h2 id="compatibility-elements-title">오행 분포 비교</h2>
          <span class="muted micro">겉글자 8개 기준</span>
        </div>
        <div class="compatibility-element-row compatibility-legend">
          <span></span>
          <span class="compatibility-name compatibility-first"></span>
          <span class="compatibility-name compatibility-second"></span>
        </div>
        ${meters}
      </section>`;
    for (const element of result.querySelectorAll('.compatibility-first .compatibility-name, .compatibility-legend .compatibility-first')) {
      element.textContent = first.name;
    }
    for (const element of result.querySelectorAll('.compatibility-second .compatibility-name, .compatibility-legend .compatibility-second')) {
      element.textContent = second.name;
    }
  }

  firstSelect.addEventListener('change', render);
  secondSelect.addEventListener('change', render);

  return function refresh() {
    const next = getProfiles();
    profiles = next.profiles;
    const selectedFirst = profiles.has(firstSelect.value) ? firstSelect.value : next.activeId;
    const alternate = [...profiles.keys()].find(id => id !== selectedFirst) ?? '';
    const selectedSecond = profiles.has(secondSelect.value) ? secondSelect.value : alternate;
    for (const select of [firstSelect, secondSelect]) {
      const choices = [...profiles].map(([id, { name }]) => new Option(name, id));
      select.replaceChildren(new Option('인물 선택', ''), ...choices);
    }
    firstSelect.value = selectedFirst;
    secondSelect.value = selectedSecond;
    render();
  };
}
