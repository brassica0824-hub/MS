import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HEAVEN_PREVIEW_URL', 'http://127.0.0.1:3010/')
OUT = Path(os.environ.get('HEAVEN_PREVIEW_OUTPUT', 'previews'))
OUT.mkdir(exist_ok=True)

AUDIO_GUARD = '''
(() => {
  window.audioRequests = 0;
  const mute = () => { window.audioRequests += 1; };
  Object.defineProperty(window, 'speechSynthesis', { value: {
    speak: mute,
    getVoices: () => [], cancel: () => {}
  }});
  window.SpeechRecognition = class { constructor() { mute(); } };
  window.webkitSpeechRecognition = window.SpeechRecognition;
  HTMLMediaElement.prototype.play = async () => { mute(); };
  navigator.mediaDevices.getUserMedia = async () => {
    mute();
    throw new DOMException('Media capture is disabled in this test.', 'NotAllowedError');
  };
})();
'''


def shot(page, name):
    page.evaluate('document.fonts.ready')
    page.screenshot(path=OUT / (name + '.png'), full_page=True, animations='disabled')


def width_check(page):
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')


def type_answer(page, text):
    page.get_by_role('textbox', name='궁금한 점').fill(text)
    page.get_by_role('button', name='질문 보내기', exact=True).click()


def caption(page, text):
    expect(page.locator('.caption-dialogue')).to_contain_text(text)


def begin(page, topic, birth):
    page.get_by_role('button', name='상세 입력').click()
    intake = page.get_by_role('form', name='한 번에 상담하기')
    intake.get_by_role('button', name=topic, exact=True).click()
    intake.get_by_role('textbox', name='생년월일과 태어난 시각').fill(birth)
    intake.get_by_role('button', name='사주 풀이 시작하기').click()


def chapter(page, title, position, total):
    expect(page.get_by_role('heading', name=title, exact=True)).to_be_visible()
    expect(page.get_by_label(f'전체 {total}개 이야기 중 {position}번째')).to_be_visible()
    width_check(page)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium')
    desktop = browser.new_page(viewport={'width': 1440, 'height': 1000}, locale='ko-KR')
    desktop.add_init_script(AUDIO_GUARD)
    desktop.goto(BASE, wait_until='networkidle')
    expect(desktop).to_have_title('GOD生 살롱')
    expect(desktop.get_by_role('link', name='갓생살롱 홈')).to_contain_text('GOD生 살롱')
    expect(desktop.get_by_role('form', name='첫 화면 출생 정보')).to_be_visible()
    expect(desktop.get_by_role('button', name='옥황상제에게 묻기')).to_have_count(0)
    width_check(desktop)
    library = desktop.get_by_role('region', name='상담 주제')
    pictures = library.locator('.topic-card-art')
    expect(pictures).to_have_count(20)
    sources = pictures.evaluate_all('(images) => images.map(image => image.getAttribute("src"))')
    assert len(set(sources)) == len(sources)
    for picture in pictures.all():
        picture.scroll_into_view_if_needed()
        expect(picture).to_have_js_property('naturalWidth', 512)
    desktop.get_by_role('link', name='갓생살롱 홈').click()
    featured = library.get_by_role('region', name='추천 상담')
    expect(featured.get_by_role('heading', name='너에 사주를 파헤져 주마')).to_be_visible()
    expect(featured.get_by_text('종합 사주', exact=True)).to_have_count(0)
    expect(featured.get_by_role('button', name='이 상담 보기')).to_have_count(0)
    quick_intake = featured.get_by_role('form', name='첫 화면 출생 정보')
    quick_birth = quick_intake.get_by_role('textbox', name='생년월일과 태어난 시각')
    expect(quick_birth).to_have_attribute('placeholder', '0000.00.00 .00.00')
    expect(quick_intake.get_by_role('combobox', name='달력 종류')).to_have_value('solar')
    quick_birth.fill('19950516')
    featured.get_by_role('button', name='다음 추천 상담').click()
    expect(featured.get_by_role('heading', name='마음이 가는 쪽으로')).to_be_visible()
    expect(quick_birth).to_have_value('1995.05.16')
    love_cover = library.get_by_role('button', name='애정운', exact=True).locator('.topic-card-art').get_attribute('src')
    expect(featured.locator('.featured-art')).to_have_attribute('src', love_cover)
    library.get_by_role('button', name='애정운', exact=True).click()
    love_detail = desktop.get_by_role('dialog', name='애정운')
    expect(love_detail.get_by_text('썸·인연')).to_be_visible()
    expect(love_detail.locator('.topic-detail-art')).to_have_attribute('src', love_cover)
    love_detail.get_by_role('button', name='닫기').click()
    featured.get_by_role('button', name='이전 추천 상담').click()
    expect(library.get_by_role('button', name='재물운')).to_be_visible()
    shot(desktop, 'consultation-catalog-desktop')
    library.get_by_role('button', name='일과 재물', exact=True).click()
    expect(library.get_by_role('button', name='애정운')).to_have_count(0)
    search = library.get_by_role('searchbox', name='상담 주제 검색')
    search.fill('찾을 수 없는 주제')
    expect(library.get_by_role('status')).to_contain_text('해당하는 주제가 없어요')
    search.fill('재물')
    library.get_by_role('button', name='재물운').click()
    detail = desktop.get_by_role('dialog', name='재물운')
    expect(detail.get_by_text('소비 성향')).to_be_visible()
    detail.get_by_role('button', name='이 주제 풀이 받기').click()
    expect(desktop.get_by_role('list', name='상담 단계').get_by_text('출생 정보')).to_have_attribute('aria-current', 'step')
    chosen_intake = desktop.get_by_role('form', name='한 번에 상담하기')
    expect(chosen_intake.locator('.intake-heading')).to_contain_text('재물운')
    expect(chosen_intake.get_by_role('textbox', name='생년월일과 태어난 시각')).to_have_value('1995.05.16')
    topic_choices = chosen_intake.get_by_role('button', name='재물운', exact=True)
    expect(topic_choices).not_to_be_visible()
    chosen_intake.get_by_text('주제 바꾸기', exact=True).click()
    expect(topic_choices).to_have_attribute('aria-pressed', 'true')
    desktop.get_by_role('button', name='첫 화면').click()
    expect(desktop.get_by_role('button', name='예시 상담 체험')).to_have_count(0)
    quick_birth.fill('1995.05.16 .25.00')
    quick_intake.get_by_role('button', name='사주 보기', exact=True).click()
    expect(quick_intake.get_by_role('alert')).to_contain_text('0000.00.00 .00.00')
    quick_birth.fill('1995.05.16 .14.30 양력')
    quick_intake.get_by_role('button', name='사주 보기', exact=True).click()
    chapter(desktop, '타고난 기질과 강점', 1, 5)
    expect(desktop.get_by_role('form', name='한 번에 상담하기')).to_have_count(0)
    expect(desktop.get_by_role('list', name='상담 단계').get_by_text('사주 풀이')).to_have_attribute('aria-current', 'step')
    expect(desktop.get_by_role('region', name='사주 풀이')).to_contain_text('겁재(劫財)')
    type_answer(desktop, '직업운이 궁금해요')
    expect(desktop.get_by_role('region', name='질문에 대한 답변')).to_contain_text('정관')
    desktop.get_by_role('button', name='듣던 사주 풀이로 돌아가기').click()
    shot(desktop, 'saju-overview-desktop')

    mobile = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                              device_scale_factor=1, reduced_motion='no-preference', locale='ko-KR')
    mobile.add_init_script(AUDIO_GUARD)
    errors, missing = [], []
    mobile.on('pageerror', lambda error: errors.append(str(error)))
    mobile.on('response', lambda res: missing.append((res.status, res.url)) if res.status >= 400 and 'assets/' in res.url else None)
    mobile.goto(BASE, wait_until='networkidle')
    width_check(mobile)
    expect(mobile.get_by_role('button', name='만세력 보기')).to_have_count(0)
    expect(mobile.get_by_role('button', name='만세력만 보기')).to_have_count(0)
    expect(mobile.get_by_role('button', name='서비스 이용 안내')).to_be_visible()
    shot(mobile, 'consultation-catalog-mobile')
    mobile.get_by_role('button', name='상세 입력').click()
    caption(mobile, '시간 모르겠으면 날짜만')
    expect(mobile.locator('.hero')).to_have_attribute('data-speaking', 'underworld')
    assert mobile.locator('.mouth-underworld').evaluate('(mouth) => getComputedStyle(mouth, "::before").animationName') == 'speak-mouth'
    intake = mobile.get_by_role('form', name='한 번에 상담하기')
    expect(intake.get_by_text('Gemini 연결은 현재 준비 중이에요.', exact=False)).to_have_count(0)
    entry = intake.get_by_role('textbox', name='생년월일과 태어난 시각')
    expect(intake.get_by_role('textbox')).to_have_count(1)
    expect(entry).to_have_attribute('placeholder', '0000.00.00  00시00분')
    intake.get_by_role('button', name='애정운', exact=True).click()
    entry.fill('950230 오후 2시 30분')
    intake.get_by_role('button', name='사주 풀이 시작하기').click()
    expect(mobile.get_by_role('alert')).to_have_text('실제 달력에 있는 날짜를 입력해 주세요.')
    entry.fill('950516 오후 2시 30분')
    entry.press('Tab')
    expect(entry).to_have_value('1995.05.16  14시30분')
    expect(intake.locator('.birth-hint')).to_contain_text('1995.05.16')
    shot(mobile, 'saju-birth-mobile')
    intake.get_by_role('button', name='사주 풀이 시작하기').click()
    chapter(mobile, '연애 스타일', 1, 4)
    expect(mobile.locator('.show-scenario')).to_contain_text('친구한테 보낼 답장')
    expect(mobile.get_by_role('region', name='사주 풀이')).to_contain_text('정미(丁未)')
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('辛巳')
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('丁未')
    caption(mobile, '그냥 같이 커피 마시자고 해.')
    expect(mobile.locator('.caption-line strong')).to_have_text(['염라대왕'])
    expect(mobile.get_by_role('button', name='두 사람의 의견 듣기')).to_have_count(0)
    assert mobile.url == BASE
    shot(mobile, 'talkshow-love-mobile')

    mobile.get_by_role('button', name='옥황상제에게 질문').click()
    expect(mobile.get_by_role('textbox', name='궁금한 점')).to_be_focused()
    type_answer(mobile, '제가 먼저 선톡해도 될까요?')
    answer = mobile.get_by_role('region', name='질문에 대한 답변')
    expect(answer).to_contain_text('답을 재촉하지 않는')
    expect(answer).to_be_focused()
    expect(answer.locator('.caption-line strong')).to_have_text(['옥황상제'])
    expect(mobile.locator('.hero')).to_have_attribute('data-host', 'jade')
    type_answer(mobile, '답장이 없으면 어떡하죠?')
    expect(answer).to_contain_text('답장이 없을 때')
    expect(answer).to_contain_text('답장이 없으면 어떡하죠?')
    type_answer(mobile, '왜요?')
    expect(answer).to_contain_text('확인된 사실')
    expect(mobile.locator('.caption-reply')).to_contain_text('왜요?')
    shot(mobile, 'talkshow-question-mobile')
    mobile.get_by_role('button', name='듣던 사주 풀이로 돌아가기').click()
    expect(mobile.locator('.caption-reply')).to_have_count(0)
    chapter(mobile, '연애 스타일', 1, 4)
    expect(mobile.locator('.caption-line strong')).to_have_text(['염라대왕'])
    for position, name in enumerate(['썸·인연', '잘 맞는 유형', '조언'], 2):
        mobile.get_by_role('button', name='다음 풀이').click()
        chapter(mobile, name, position, 4)
    mobile.get_by_role('button', name='만세력 보기').click()
    expect(mobile.locator('.pillar').last).to_contain_text('정미')
    expect(mobile.locator('.pillar-missing')).to_have_count(0)
    mobile.get_by_role('button', name='닫기', exact=True).click()
    mobile.get_by_role('button', name='사주 풀이 전체 보기').click()
    result = mobile.get_by_role('dialog', name='상담 결과')
    expect(result).to_be_visible()
    result.get_by_role('button', name='사주 풀이 펼치기').click()
    expect(result.get_by_role('region', name='사주 풀이')).to_contain_text('정미(丁未)')
    result.get_by_role('button', name='목차').click()
    result.get_by_role('button', name='잘 맞는 유형').click()
    expect(result.locator('.book-excerpt')).to_contain_text('잘 맞는 유형')
    shot(mobile, 'saju-result-mobile')
    expect(result.get_by_role('button', name='상담 보관함')).to_have_count(0)
    assert mobile.evaluate("localStorage.getItem('heaven-underworld.archive.v1') === null")

    mobile.set_viewport_size({'width': 320, 'height': 640})
    mobile.goto(BASE)
    begin(mobile, '재물운', '950516')
    chapter(mobile, '소비 성향', 1, 3)
    expect(mobile.locator('.show-scenario')).to_contain_text('장바구니')
    expect(mobile.get_by_role('region', name='사주 풀이')).to_contain_text('편재(偏財)')
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('미상')
    shot(mobile, 'talkshow-wealth-mobile')
    mobile.get_by_role('button', name='만세력 보기').click()
    expect(mobile.locator('.pillar-missing')).to_have_text('출생 시간 모름')
    mobile.get_by_role('button', name='닫기', exact=True).click()
    mobile.get_by_role('button', name='다음 풀이').click()
    chapter(mobile, '재물운의 전통 해석', 2, 3)
    mobile.reload()
    mobile.get_by_role('button', name='사주 풀이 이어가기').click()
    chapter(mobile, '재물운의 전통 해석', 2, 3)
    mobile.get_by_role('button', name='다음 풀이').click()
    chapter(mobile, '금전 습관', 3, 3)
    mobile.get_by_role('button', name='다른 주제', exact=True).click()
    mobile.get_by_role('button', name='올해 운세', exact=True).click()
    chapter(mobile, '올해의 우선순위', 1, 3)
    assert mobile.url == BASE
    assert not errors, errors
    assert not missing, missing

    desktop.goto(BASE)
    desktop.get_by_role('button', name='상세 입력').click()
    own_birth = desktop.get_by_role('group', name='내 사연과 출생 정보')
    own_birth.get_by_role('textbox', name='생년월일과 태어난 시각').fill('궁합\n2024년 11월 3일 오전 한 시 반')
    own_birth.get_by_text('출생 지역 ·', exact=False).click()
    own_birth.get_by_role('combobox', name='출생 지역과 시간대').select_option('America/Los_Angeles')
    desktop.get_by_role('checkbox', name='동의한 상대의 출생 정보도 함께 볼게요. (선택)').check()
    desktop.get_by_role('textbox', name='상대 생년월일과 태어난 시각').fill('음력 1997년 8월 15일')
    desktop.get_by_role('button', name='사주 풀이 시작하기').click()
    expect(desktop.get_by_role('alert')).to_contain_text('같은 시각이 두 번')
    own_birth.get_by_role('combobox', name='같은 시각 중 어느 쪽이었나요?').select_option('unknown')
    desktop.get_by_role('button', name='사주 풀이 시작하기').click()
    chapter(desktop, '두 사람의 리듬', 1, 3)
    desktop.get_by_role('button', name='만세력 보기').click()
    expect(desktop.get_by_role('heading', name='상대의 만세력')).to_be_visible()
    expect(desktop.locator('.pillar-missing')).to_have_count(2)
    desktop.get_by_role('button', name='닫기', exact=True).click()
    type_answer(desktop, '둘이 궁합이 잘 맞을까요?')
    caption(desktop, '두 사람의 일간은 각각')
    assert desktop.evaluate('window.audioRequests') == 0
    assert mobile.evaluate('window.audioRequests') == 0
    browser.close()
    print('Verified chapter-only progression, contextual questions, resume, topic changes, normalized birth input, chart, single speaker per panel, and no audio or microphone use.')
