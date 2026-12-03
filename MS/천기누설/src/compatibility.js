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
      strength: '두 사람의 일간 오행이 같으니 힘을 쓰는 방식이 닮았는지 살펴보아라. 함께할 때 편안한 속도와 말투부터 찾아보는 것이 좋겠구나.',
    };
  }

  const isSupporting = gap === 1 || gap === 4;
  const [from, to] = gap <= 2 ? [first.stem, second.stem] : [second.stem, first.stem];
  if (isSupporting) {
    return {
      label: '상생', direction: `${from} → ${to}`, combination,
      strength: `${from}의 기운이 ${to}를 돕는 흐름으로 읽느니라. 함께할 때 서로 어떤 몫을 맡는지 살피고 고마웠던 일을 말하여라.`,
    };
  }

  return {
    label: '상극', direction: `${from} → ${to}`, combination,
    strength: `${from}이 ${to}를 조절하는 흐름으로 읽느니라. 기준이 엇갈리거든 서로 놓친 대목을 채워 줄 수 있을지 살펴라.`,
  };
}

function compareBranches(first, second) {
  const branches = `${first.names[1]} · ${second.names[1]}`;
  if (findPair(branchUnions, first.names[1], second.names[1])) {
    return {
      label: '육합', branches,
      adjustment: '일지 육합은 서로에게 익숙함을 느끼기 쉬운 조합으로 보느니라. 편안한 사이라도 홀로 쉴 때와 함께할 때는 말로 맞추어라.',
    };
  }
  if (findPair(branchClashes, first.names[1], second.names[1])) {
    return {
      label: '육충', branches,
      adjustment: '일지 육충은 두 사람이 달라진 일상에 어떻게 반응하는지 살피는 단서로구나. 약속이 바뀌거나 뜻이 갈릴 때 어찌 알릴지 미리 정하여라.',
    };
  }
  if (first.names[1] === second.names[1]) {
    return {
      label: '같은 일지', branches,
      adjustment: '일지가 같으니 생활 속도가 닮았다고 느낄 수 있느니라. 쉬는 시간과 연락 횟수는 서로 바라는 바를 따로 물어라.',
    };
  }
  return {
    label: '서로 다른 일지', branches,
    adjustment: '각자가 편안히 여기는 일상을 살펴보아라. 연락과 약속, 혼자 쉬는 때 가운데 하나를 골라 뜻을 나누어라.',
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
    const greatestGap = Math.max(...elements.map(({ first, second }) => Math.abs(first - second)));
    const differing = elements.filter(({ first, second }) => Math.abs(first - second) === greatestGap);
    const elementReading = greatestGap
      ? `겉글자에서 비중 차이가 가장 큰 오행은 ${differing.map(({ element, first, second }) => `${element}(${first}개와 ${second}개)`).join(', ')}으로구나. ${differing.map(({ element }) => ELEMENT_INFO[element].theme).join(', ')}을 예로 들어 각자가 일할 때나 쉴 때 중요하게 보는 점을 물어 보아라.`
      : '겉글자에서 센 오행의 개수가 같구나. 같은 오행이라도 자리와 글자의 조합에 따라 풀이가 달라지니, 실제 생활에서 어떤 점을 비슷하게 느끼는지 말해 보아라.';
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
        <details class="source-note">
          <summary>오행 차이 풀이 보기</summary>
          <p>${elementReading}</p>
          <p>앞 숫자는 첫 번째 인물, 뒤 숫자는 두 번째 인물 기준이니라. 다음에 의논할 일이 생기거든 각자가 꼭 지키고 싶은 조건 하나씩을 말하고, 둘 다 해 볼 수 있는 작은 약속을 정하여라.</p>
        </details>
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
