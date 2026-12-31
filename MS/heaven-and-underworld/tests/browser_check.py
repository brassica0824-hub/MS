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
    expect(page.locator('.caption-dialogue').filter(has_text=text).first).to_be_visible()


def start(page):
    page.get_by_role('button', name='사주 입력하기').click()
    return page.get_by_role('form', name='출생 정보')


def begin(page, topic, birth):
    intake = start(page)
    intake.get_by_role('combobox', name='살펴볼 운').select_option(topic)
    intake.get_by_role('textbox', name='생년월일').fill(birth)
    intake.get_by_role('button', name='사주 풀이 보기').click()


def chapter(page, title, total):
    expect(page.get_by_role('heading', name=title, exact=True)).to_be_visible()
    expect(page.locator('.reading-chapter')).to_have_count(total)
    width_check(page)


def change_topic(page, name):
    page.get_by_text('다른 운 보기', exact=True).click()
    page.locator('.show-topics').get_by_role('button', name=name, exact=True).click()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium')
    intro = browser.new_page(viewport={'width': 320, 'height': 640}, reduced_motion='no-preference', locale='ko-KR')
    intro.goto(BASE)
    poem = intro.get_by_role('region', name='하루를 마치는 시').locator('p')
    expect(poem).to_have_count(4)
    delays = poem.evaluate_all("(lines) => lines.map(line => parseFloat(getComputedStyle(line).animationDelay))")
    assert len(set(delays)) == 4 and delays == sorted(delays)
    expect(poem.first).to_contain_text('수고 많았어')
    expect(poem.last).to_contain_text('고생 많았어')
    intro.evaluate('document.fonts.ready')
    assert poem.evaluate_all("(lines) => lines.every(line => line.clientHeight <= Math.ceil(parseFloat(getComputedStyle(line).lineHeight)))")
    expect(intro.get_by_role('form', name='출생 정보')).to_have_count(0)
    expect(intro.locator('.story-cover .featured-art')).to_have_css('animation-name', 'story-cover-pullback')
    width_check(intro)
    expect(intro.get_by_role('form', name='출생 정보')).to_be_visible(timeout=7500)
    expect(intro.get_by_role('heading', name='태어난 때를 알려줘')).to_be_focused()
    expect(intro.locator('.moonlight-intake')).to_be_visible()
    expect(intro.locator('.moonlight-submit')).to_be_in_viewport(ratio=1)
    expect(intro.locator('.featured-art')).to_be_visible()
    intro.get_by_role('button', name='뒤로').click()
    expect(poem.last).to_have_css('animation-name', 'none')
    intro.get_by_role('button', name='운세 둘러보기').click()
    expect(intro.get_by_role('heading', name='주제별 운세')).to_be_in_viewport()
    assert intro.locator('.topic-card strong').evaluate_all(
        '(labels) => labels.every(el => el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)))')
    width_check(intro)
    intro.close()

    desktop = browser.new_page(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce', locale='ko-KR')
    desktop.add_init_script(AUDIO_GUARD)
    desktop.goto(BASE, wait_until='networkidle')
    expect(desktop).to_have_title('GOD生 살롱')
    expect(desktop.get_by_role('link', name='갓생살롱 홈')).to_contain_text('GOD生 살롱')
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
    featured = library.locator('.story-cover')
    expect(featured.get_by_role('heading', name='너의 사주를 파헤쳐 주마')).to_be_visible()
    expect(featured.get_by_role('button')).to_have_count(1)
    expect(featured.get_by_role('button', name='사주 입력하기')).to_be_in_viewport()
    assert featured.locator('.featured-art').bounding_box()['width'] == 1440
    desktop.get_by_role('button', name='이용 안내 열기').click()
    expect(desktop.get_by_role('dialog', name='서비스 이용 안내')).to_be_visible()
    desktop.keyboard.press('Escape')
    expect(featured.locator('.story-poem p').last).to_have_css('animation-name', 'none')
    love_cover = library.get_by_role('button', name='애정운', exact=True).locator('.topic-card-art').get_attribute('src')
    library.get_by_role('button', name='애정운', exact=True).click()
    love_detail = desktop.get_by_role('dialog', name='애정운')
    expect(love_detail.get_by_text('썸·인연')).to_be_visible()
    expect(love_detail.locator('.topic-detail-art')).to_have_attribute('src', love_cover)
    love_detail.get_by_role('button', name='닫기').click()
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
    chosen_intake = desktop.get_by_role('form', name='출생 정보')
    expect(chosen_intake.get_by_role('combobox', name='살펴볼 운')).to_have_value('wealth')
    desktop.get_by_role('button', name='뒤로').click()
    intake = start(desktop)
    intake.get_by_role('textbox', name='생년월일').fill('1995.05.16 .25.00')
    intake.get_by_role('button', name='사주 풀이 보기').click()
    expect(intake.get_by_role('alert')).to_contain_text('생년월일')
    intake.get_by_role('textbox', name='생년월일').fill('1995.05.16 .14.30 양력')
    intake.get_by_role('button', name='사주 풀이 보기').click()
    chapter(desktop, '타고난 기질과 강점', 5)
    expect(desktop.get_by_role('form', name='출생 정보')).to_have_count(0)
    expect(desktop.get_by_role('region', name='사주 풀이', exact=True).first).to_contain_text('겁재(劫財)')
    type_answer(desktop, '직업운이 궁금해요')
    expect(desktop.locator('.question-answer').last).to_contain_text('정관')
    shot(desktop, 'saju-overview-desktop')

    mobile = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                              device_scale_factor=1, reduced_motion='reduce', locale='ko-KR')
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
    expect(mobile.get_by_role('button', name='사주 입력하기')).to_be_in_viewport()
    mobile.screenshot(path=OUT / 'story-cover-mobile.png', animations='disabled')
    intake = start(mobile)
    entry = intake.get_by_role('textbox', name='생년월일')
    birth_time = intake.get_by_role('textbox', name='태어난 시각')
    expect(entry).to_have_attribute('placeholder', '0000.00.00')
    expect(birth_time).to_have_attribute('placeholder', '00.00')
    expect(intake.get_by_role('radio', name='양력')).to_be_checked()
    intake.get_by_role('radio', name='음력').check()
    expect(intake.get_by_role('checkbox', name='윤달')).to_be_visible()
    intake.get_by_role('radio', name='음력').press('ArrowLeft')
    expect(intake.get_by_role('radio', name='양력')).to_be_checked()
    expect(intake.get_by_role('checkbox', name='윤달')).to_have_count(0)
    intake.get_by_role('combobox', name='살펴볼 운').select_option('love')
    entry.fill('950230')
    intake.get_by_role('button', name='사주 풀이 보기').click()
    expect(intake.get_by_role('alert')).to_have_text('실제 달력에 있는 날짜를 입력해 주세요.')
    expect(entry).to_be_focused()
    entry.fill('950516')
    birth_time.fill('오후 2시 30분')
    birth_time.press('Tab')
    expect(entry).to_have_value('1995.05.16')
    expect(birth_time).to_have_value('14.30')
    shot(mobile, 'saju-birth-mobile')
    intake.get_by_role('button', name='사주 풀이 보기').click()
    chapter(mobile, '연애 스타일', 4)
    for name in ['썸·인연', '잘 맞는 유형', '조언']:
        expect(mobile.get_by_role('heading', name=name, exact=True)).to_be_visible()
    expect(mobile.get_by_role('button', name='다음 풀이')).to_have_count(0)
    expect(mobile.get_by_role('form', name='풀이 전에 물어보기')).to_have_count(0)
    invitation = mobile.get_by_text('이 풀이에서 더 궁금한 점이 있소?', exact=True)
    expect(invitation).to_have_count(1)
    mobile.get_by_text('내 사주 글자와 오행', exact=True).click()
    expect(mobile.get_by_label('오행별 겉글자 개수').locator('li')).to_have_count(5)
    expect(mobile.locator('.show-scenario')).to_contain_text('친구한테 보낼 답장')
    expect(mobile.locator('.reading-landscape')).to_have_attribute('src', love_cover)
    reading = mobile.get_by_role('region', name='사주 풀이', exact=True).first
    expect(reading).to_contain_text('정미(丁未)')
    expect(reading.get_by_text('호감이 깊어질수록', exact=False)).to_be_visible()
    expect(mobile.get_by_text('일상에 적용하기', exact=True)).to_have_count(0)
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('辛巳')
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('丁未')
    caption(mobile, '그냥 같이 커피 마시자고 해.')
    expect(mobile.locator('.show-panel > .caption-dialogue .caption-line strong')).to_have_text(['염라대왕'] * 4)
    mobile.get_by_role('navigation', name='풀이 목차').get_by_role('link', name='잘 맞는 유형').click()
    expect(mobile.get_by_role('heading', name='잘 맞는 유형')).to_be_in_viewport()

    type_answer(mobile, '제가 먼저 선톡해도 될까요?')
    answers = mobile.locator('.question-answer')
    expect(answers.last).to_contain_text('답을 재촉하지 않는')
    expect(answers.last).to_be_focused()
    expect(answers.last.locator('.caption-line strong')).to_have_text(['옥황상제'])
    expect(invitation).to_have_count(0)
    expect(mobile.locator('.hero')).to_have_attribute('data-host', 'jade')
    type_answer(mobile, '답장이 없으면 어떡하죠?')
    expect(answers.last).to_contain_text('답장이 없을 때')
    expect(answers.last).to_contain_text('답장이 없으면 어떡하죠?')

    change_topic(mobile, '재물운')
    chapter(mobile, '소비 성향', 3)
    expect(answers).to_have_count(0)
    expect(invitation).to_have_count(1)
    change_topic(mobile, '애정운')
    chapter(mobile, '썸·인연', 4)
    expect(answers).to_have_count(2)
    expect(invitation).to_have_count(0)
    type_answer(mobile, '왜요?')
    expect(answers.last).to_contain_text('확인된 사실')
    expect(answers.last.locator('.caption-reply')).to_contain_text('왜요?')
    expect(answers).to_have_count(3)
    shot(mobile, 'talkshow-question-mobile')
    mobile.get_by_role('button', name='만세력 보기').click()
    expect(mobile.locator('.pillar').last).to_contain_text('정미')
    expect(mobile.locator('.pillar-missing')).to_have_count(0)
    mobile.get_by_role('button', name='닫기', exact=True).click()
    expect(mobile.get_by_role('button', name='상담 보관함')).to_have_count(0)
    assert mobile.evaluate("localStorage.getItem('heaven-underworld.archive.v1') === null")

    mobile.set_viewport_size({'width': 320, 'height': 640})
    mobile.goto(BASE)
    expect(mobile.get_by_role('button', name='사주 입력하기')).to_be_in_viewport()
    begin(mobile, 'wealth', '950516')
    chapter(mobile, '소비 성향', 3)
    expect(mobile.locator('.show-scenario')).to_contain_text('장바구니')
    expect(mobile.get_by_role('region', name='사주 풀이', exact=True).first).to_contain_text('편재(偏財)')
    mobile.get_by_text('내 사주 글자와 오행', exact=True).click()
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('미상')
    shot(mobile, 'talkshow-wealth-mobile')
    mobile.get_by_role('button', name='만세력 보기').click()
    expect(mobile.locator('.pillar-missing')).to_have_text('출생 시간 모름')
    mobile.get_by_role('button', name='닫기', exact=True).click()
    mobile.reload()
    mobile.get_by_role('button', name='사주 풀이 이어가기').click()
    chapter(mobile, '재물운의 전통 해석', 3)
    change_topic(mobile, '올해 운세')
    chapter(mobile, '올해의 우선순위', 3)
    mobile.get_by_role('button', name='운세 둘러보기').click()
    expect(mobile.get_by_role('heading', name='주제별 운세')).to_be_in_viewport()
    mobile.get_by_role('button', name='재물운', exact=True).click()
    mobile.get_by_role('button', name='이 주제 풀이 받기').click()
    chapter(mobile, '소비 성향', 3)
    expect(mobile.get_by_role('form', name='출생 정보')).to_have_count(0)
    assert mobile.url == BASE
    assert not errors, errors
    assert not missing, missing

    desktop.goto(BASE)
    intake = start(desktop)
    own_birth = intake.get_by_role('group', name='내 출생 정보')
    intake.get_by_role('combobox', name='살펴볼 운').select_option('compatibility')
    own_birth.get_by_role('textbox', name='생년월일').fill('2024년 11월 3일 오전 한 시 반')
    own_birth.get_by_text('출생 지역 ·', exact=False).click()
    own_birth.get_by_role('combobox', name='출생 지역과 시간대').select_option('America/Los_Angeles')
    intake.get_by_role('checkbox', name='동의한 상대의 출생 정보도 함께 볼게요.').check()
    intake.get_by_role('textbox', name='상대 생년월일').fill('음력 1997년 8월 15일')
    intake.get_by_role('button', name='사주 풀이 보기').click()
    expect(desktop.get_by_role('alert')).to_contain_text('같은 시각이 두 번')
    own_birth.get_by_role('combobox', name='같은 시각 중 어느 쪽이었나요?').select_option('unknown')
    intake.get_by_role('button', name='사주 풀이 보기').click()
    chapter(desktop, '두 사람의 리듬', 3)
    desktop.get_by_role('button', name='만세력 보기').click()
    expect(desktop.get_by_role('heading', name='상대의 만세력')).to_be_visible()
    expect(desktop.locator('.pillar-missing')).to_have_count(2)
    desktop.get_by_role('button', name='닫기', exact=True).click()
    type_answer(desktop, '둘이 궁합이 잘 맞을까요?')
    caption(desktop, '두 사람의 일간은 각각')
    assert desktop.evaluate('window.audioRequests') == 0
    assert mobile.evaluate('window.audioRequests') == 0
    browser.close()
    print('Verified direct entry into complete readings, one invitation per topic, contextual answers after topic changes, session resume, birth validation, chart data and silent captions.')
