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
      strength: '태어난 날의 앞글자에 해당하는 오행이 두 사람 모두 같아요. 일을 시작하는 속도나 대화하는 방식이 닮았다고 느낀 적이 있는지 이야기해 보세요.',
    };
  }

  const isSupporting = gap === 1 || gap === 4;
  const [from, to] = gap <= 2 ? [first.stem, second.stem] : [second.stem, first.stem];
  if (isSupporting) {
    return {
      label: '상생', direction: `${from} → ${to}`, combination,
      strength: `전통에서는 ‘${from}’ 쪽이 ‘${to}’ 쪽에 도움을 주기 쉬운 관계로 봐요. 서로 잘하는 일을 나눠 맡아 보고, 고마웠던 일 하나를 전해 봐도 좋아요.`,
    };
  }

  return {
    label: '상극', direction: `${from} → ${to}`, combination,
    strength: `전통에서는 ‘${from}’ 쪽이 ‘${to}’ 쪽의 속도나 방향을 바꾸는 관계로 봐요. 의견이 다를 때는 각자 어떤 점이 걱정되는지부터 들어 보세요. 한 사람이 놓친 일을 다른 사람이 챙길 수도 있어요.`,
  };
}

function compareBranches(first, second) {
  const branches = `${first.names[1]} · ${second.names[1]}`;
  if (findPair(branchUnions, first.names[1], second.names[1])) {
    return {
      label: '육합', branches,
      adjustment: '육합은 함께 지낼 때 서로에게 친숙함을 느끼기 쉬운 조합이에요. 편한 사이에서도 혼자 쉬고 싶은 시간과 함께할 시간을 물어보면 좋아요.',
    };
  }
  if (findPair(branchClashes, first.names[1], second.names[1])) {
    return {
      label: '육충', branches,
      adjustment: '육충은 두 사람이 갑작스러운 변화에 다르게 반응할 수 있다고 보는 조합이에요. 약속이 바뀌면 언제 어떻게 알릴지 미리 얘기해 두면 편해요.',
    };
  }
  if (first.names[1] === second.names[1]) {
    return {
      label: '같은 일지', branches,
      adjustment: '태어난 날의 뒷글자가 같아요. 생활 습관이 비슷하다고 느낄 수 있어요. 쉬는 시간이나 연락 횟수는 각자 어느 정도가 편한지 물어봐요.',
    };
  }
  return {
    label: '서로 다른 일지', branches,
    adjustment: '연락은 얼마나 자주 하고 싶은지, 혼자 쉴 시간은 얼마나 필요한지 서로 물어보세요. 편하게 얘기할 수 있는 주제 하나면 충분해요.',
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
      status.textContent = profiles.size < 2 ? '궁합을 보려면 인물 관리에서 한 명 더 추가해 주세요.'
        : same ? '서로 다른 두 사람을 골라 주세요.' : '비교할 사람 두 명을 골라 주세요.';
      return;
    }

    status.textContent = '';
    const firstChart = calculateProfile(first.birth);
    const secondChart = calculateProfile(second.birth);
    const { stem, branch, elements } = compatibilityFor(firstChart, secondChart);
    const greatestGap = Math.max(...elements.map(({ first, second }) => Math.abs(first - second)));
    const differing = elements.filter(({ first, second }) => Math.abs(first - second) === greatestGap);
    const elementReading = greatestGap
      ? `오행 중 개수 차이가 가장 큰 항목은 ${differing.map(({ element, first, second }) => `${element} (${first}개와 ${second}개)`).join(', ')} 항목이에요. ‘${differing.map(({ element }) => ELEMENT_INFO[element].theme).join('’, ‘')}’에서 두 사람이 어떤 점을 중요하게 생각하는지 물어보세요.`
      : '사주에 나온 오행의 개수가 두 사람 모두 같아요. 같은 오행도 어느 자리에 있는지에 따라 풀이가 달라져요. 실제로 생활하면서 닮았다고 느낀 점을 얘기해 보세요.';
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
        <h2 id="compatibility-relations-title">태어난 날로 보는 궁합</h2>
        <div class="compatibility-pair">${person(firstChart, 'first')}${person(secondChart, 'second')}</div>
        <dl class="compatibility-relations">
          <div><dt>태어난 날의 앞글자</dt><dd><strong>${stem.label}</strong> · ${stem.direction}${stem.combination ? ` · 천간합 ${stem.combination}` : ''}</dd></div>
          <div><dt>태어난 날의 뒷글자</dt><dd><strong>${branch.label}</strong> · ${branch.branches}</dd></div>
        </dl>
        <div class="compatibility-notes">
          <article><h3>잘 맞는 점</h3><p>${stem.strength}</p></article>
          <article><h3>맞춰 볼 점</h3><p>${branch.adjustment}</p></article>
        </div>
      </section>
      <section class="panel feature-panel" aria-labelledby="compatibility-elements-title">
        <div class="section-head">
          <h2 id="compatibility-elements-title">오행 분포 비교</h2>
          <span class="muted micro">사주의 여덟 글자 기준</span>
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
          <p>앞 숫자는 첫 번째 사람, 뒤 숫자는 두 번째 사람의 오행 개수예요. 함께 결정할 일이 생기면 각자 중요하게 생각하는 점부터 하나씩 말해 보세요.</p>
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
