const cycle = ['wood', 'fire', 'earth', 'metal', 'water'];
const stems = '甲乙丙丁戊己庚辛壬癸';
const readings = '갑을병정무기경신임계';
const mainQi = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬'
};
const combinations = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'];
const clashes = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];
const relationships = [
  ['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']
];
const roleHanja = {
  비견: '比肩', 겁재: '劫財', 식신: '食神', 상관: '傷官', 편재: '偏財', 정재: '正財',
  편관: '偏官', 정관: '正官', 편인: '偏印', 정인: '正印'
};
const meanings = {
  비견: '자기 기준을 지키며 동등한 사람과 역할을 나누는 힘',
  겁재: '같은 목표를 두고 경쟁하거나 자원을 함께 쓰는 일',
  식신: '익숙한 기술을 꾸준히 결과로 만들어 내는 힘',
  상관: '기존 방식의 문제를 드러내고 새 표현이나 해결책을 내는 힘',
  편재: '사람이나 거래를 통해 새로운 수입 기회를 찾는 움직임',
  정재: '정기적인 수입과 지출을 일정한 기준으로 관리하는 일',
  편관: '압박 속에서 결단을 내리고 책임을 맡는 일',
  정관: '정해진 역할과 책임, 평가 기준을 지키는 일',
  편인: '관심 있는 분야를 독자적인 방법으로 익히는 힘',
  정인: '배움과 경험을 통해 안정적으로 기반을 쌓는 힘'
};

const lenses = {
  life: ['월주', '식상', '재성', '일지', '관성'],
  love: ['일지', '일지', '비겁', '식상'],
  flirt: ['일지', '식상', '비겁'],
  reunion: ['일지', '비겁', '식상'],
  breakup: ['일지', '인성', '비겁'],
  marriage: ['일지', '재성', '관성'],
  compatibility: ['일지', '비겁', '관성'],
  wealth: ['재성', '식상', '재성'],
  work: ['관성', '편관', '식상'],
  change: ['관성', '재성', '인성'],
  business: ['식상', '비겁', '재성'],
  people: ['비겁', '관성', '일지'],
  family: ['인성', '일지', '관성'],
  health: ['월주', '인성', '일지'],
  study: ['인성', '식상', '관성'],
  movement: ['월주', '관성', '인성'],
  year: ['시기', '시기', '시기'],
  month: ['시기', '시기', '시기'],
  today: ['시기', '시기', '시기'],
  free: ['월주', '일지', '식상']
};
const groups = { 비겁: relationships[0], 식상: relationships[1], 재성: relationships[2], 관성: relationships[3], 인성: relationships[4] };

function stemFor(glyph) {
  const index = stems.indexOf(glyph);
  return { hanja: glyph, reading: readings[index], element: cycle[Math.floor(index / 2)], polarity: index % 2 ? '음' : '양' };
}

export function tenGod(dayMaster, stem) {
  const offset = (cycle.indexOf(stem.element) - cycle.indexOf(dayMaster.element) + cycle.length) % cycle.length;
  return relationships[offset][dayMaster.polarity === stem.polarity ? 0 : 1];
}

function source(chart, pillar, branch = false) {
  const stem = branch ? stemFor(mainQi[pillar.branch.hanja]) : pillar.stem;
  const position = branch ? `${pillar.name} ${pillar.branch.reading}(${pillar.branch.hanja})의 본기` : `${pillar.name} 천간`;
  return { position, stem, role: tenGod(chart.dayMaster, stem) };
}

function sources(chart) {
  const visible = chart.pillars.filter(pillar => pillar.stem);
  return [
    ...visible.filter(pillar => pillar.id !== 'day').map(pillar => source(chart, pillar)),
    ...visible.map(pillar => source(chart, pillar, true))
  ];
}

const glyph = value => `${value.reading}(${value.hanja})`;
const roleLabel = role => `${role}(${roleHanja[role]})`;
const describe = item => `${item.position} ${glyph(item.stem)} · ${roleLabel(item.role)}`;

function branchRelation(own, other, label) {
  if (!own || !other || own.hanja === other.hanja) return '';
  if (combinations.some(pair => pair.includes(own.hanja) && pair.includes(other.hanja))) {
    return ` ${glyph(own)}와 ${label} ${glyph(other)}는 전통에서 육합으로 분류해요. 두 기운이 협력하는 조건을 함께 봐요.`;
  }
  if (clashes.some(pair => pair.includes(own.hanja) && pair.includes(other.hanja))) {
    return ` ${glyph(own)}와 ${label} ${glyph(other)}는 전통에서 충으로 분류해요. 서로 다른 리듬이 맞부딪치는 부분을 살피는 단서예요.`;
  }
  return '';
}

export function natalRoles(chart, requested) {
  const roles = groups[requested] || (requested ? [requested] : null);
  return sources(chart).filter(item => !roles || roles.includes(item.role)).map(describe);
}

export function chapterEvidence(session, topic, index, practice, action) {
  const { chart, partner, reference } = session;
  const { dayMaster, pillars } = chart;
  const day = pillars.find(p => p.id === 'day');
  const month = pillars.find(p => p.id === 'month');
  const focus = lenses[topic][index];
  const dayFact = `일간 ${glyph(dayMaster)} · 일주 ${glyph(day)}`;
  const apply = topic === 'health' ? `생활 리듬을 돌아보는 풀이예요. 건강 상태와 치료는 의료진과 확인하세요. ${action}`
    : `이 장의 주제인 ‘${practice}’에 대입해 보세요. ${action}`;

  if (topic === 'compatibility' && partner && index < 2) {
    const from = index === 0 ? chart : partner;
    const to = index === 0 ? partner : chart;
    const role = tenGod(from.dayMaster, to.dayMaster);
    const partnerDay = partner.pillars.find(p => p.id === 'day');
    const relation = branchRelation(day.branch, partnerDay.branch, '상대의 일지');
    return {
      fact: `${dayFact} · 상대 일주 ${glyph(partnerDay)}`,
      interpretation: `${glyph(from.dayMaster)} 일간을 기준으로 ${glyph(to.dayMaster)} 일간은 ${roleLabel(role)}에 해당해요. 전통적으로 ${meanings[role]}을 뜻해요.${relation} ${apply}`
    };
  }
  if (focus === '시기' && reference) {
    const role = reference.stem && tenGod(dayMaster, reference.stem);
    const meaning = role ? `${glyph(dayMaster)} 일간을 기준으로 이 시기의 천간은 ${roleLabel(role)}에 해당해요. 전통 풀이에서는 ${meanings[role]}과 관련된 시기로 읽어요.`
      : '이 간지는 선택한 시기의 배경이에요.';
    const relation = branchRelation(day.branch, reference.branch, '기준 지지');
    return { fact: `${dayFact} · ${reference.label} 기준 간지 ${reference.pillar}`, interpretation: `${meaning}${relation} ${apply}` };
  }

  const positions = sources(chart);
  const themes = groups[focus] || [focus];
  const matches = positions.filter(item => themes.includes(item.role));
  const match = matches.length ? matches[index % matches.length] : null;
  const anchor = focus === '일지' ? source(chart, day, true)
    : (focus === '월주' || focus === '시기') && month.stem ? source(chart, month, true)
    : match || (month.stem ? source(chart, month) : source(chart, day, true));
  const setting = focus === '일지' ? '일지는 전통 명리에서 가까운 관계와 생활을 보는 자리예요. 본기는 그 지지를 대표하는 천간이에요.'
    : focus === '월주' && month.stem ? `월주 ${glyph(month)}의 월지는 태어난 절기의 기운을 읽는 자리예요. 본기는 그 지지를 대표하는 천간이에요.`
    : !match && groups[focus] ? `확정된 천간과 지지의 본기에서 ${focus}(${themes.join('·')})는 확인되지 않아요. 확인된 ${anchor.role}을 함께 살펴요.` : '';
  const otherWealth = focus === '재성' && matches.find(item => item.role !== anchor.role);
  const complementary = otherWealth ? ` ${otherWealth.position}의 ${glyph(otherWealth.stem)}에는 ${otherWealth.role}도 있어요. ${meanings[otherWealth.role]}도 함께 봐요.`
    : focus === '일지' ? branchRelation(day.branch, month.branch, '월지') : '';
  return {
    fact: [dayFact, describe(anchor), otherWealth && describe(otherWealth)].filter(Boolean).join(' · '),
    interpretation: `일간 ${glyph(dayMaster)}을 기준으로 ${glyph(anchor.stem)}의 십성은 ${anchor.role}에 해당해요. ${setting ? setting + ' ' : ''}전통 풀이에서는 ${meanings[anchor.role]}과 연결해 읽어요.${complementary} ${apply}`
  };
}
