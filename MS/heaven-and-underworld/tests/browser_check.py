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
    intake.get_by_role('button', name='다음').click()
    page.get_by_role('button', name='사주 풀이 보기').click()


def chapter(page, title, position, total):
    expect(page.get_by_role('heading', name=title, exact=True)).to_be_visible()
    expect(page.get_by_label(f'전체 {total}개 이야기 중 {position}번째')).to_be_visible()
    width_check(page)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium')
    intro = browser.new_page(viewport={'width': 320, 'height': 640}, reduced_motion='no-preference', locale='ko-KR')
    intro.goto(BASE)
    poem = intro.get_by_role('region', name='하루를 마치는 시').locator('p')
    expect(poem).to_have_count(8)
    delays = poem.evaluate_all("(lines) => lines.map(line => parseFloat(getComputedStyle(line).animationDelay))")
    assert len(set(delays)) == 8 and delays == sorted(delays)
    expect(intro.get_by_role('form', name='출생 정보')).to_have_count(0)
    expect(intro.locator('.story-cover .featured-art')).to_have_css('animation-name', 'story-cover-pullback')
    width_check(intro)
    expect(intro.get_by_role('form', name='출생 정보')).to_be_visible(timeout=14000)
    expect(intro.get_by_role('heading', name='언제 태어났느냐?')).to_be_focused()
    expect(intro.locator('.story-scene-art .portrait')).to_have_css('animation-name', 'story-art-defocus')
    intro.get_by_role('button', name='뒤로').click()
    expect(poem.last).to_have_css('animation-name', 'none')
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
    expect(featured.get_by_role('heading')).to_have_text('너에 사주를 파헤져 주마')
    expect(featured.get_by_role('button')).to_have_count(1)
    expect(featured.get_by_role('button', name='사주 입력하기')).to_be_in_viewport()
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
    desktop.get_by_role('button', name='출생 정보 입력').click()
    chosen_intake = desktop.get_by_role('form', name='출생 정보')
    expect(chosen_intake.get_by_role('combobox', name='살펴볼 운')).to_have_value('wealth')
    desktop.get_by_role('button', name='뒤로').click()
    desktop.get_by_role('button', name='뒤로').click()
    intake = start(desktop)
    intake.get_by_role('textbox', name='생년월일').fill('1995.05.16 .25.00')
    intake.get_by_role('button', name='다음').click()
    expect(intake.get_by_role('alert')).to_contain_text('생년월일')
    intake.get_by_role('textbox', name='생년월일').fill('1995.05.16 .14.30 양력')
    intake.get_by_role('button', name='다음').click()
    desktop.get_by_role('button', name='사주 풀이 보기').click()
    chapter(desktop, '타고난 기질과 강점', 1, 5)
    expect(desktop.get_by_role('form', name='출생 정보')).to_have_count(0)
    expect(desktop.get_by_role('region', name='사주 풀이')).to_contain_text('겁재(劫財)')
    type_answer(desktop, '직업운이 궁금해요')
    expect(desktop.get_by_role('region', name='질문에 대한 답변', exact=True)).to_contain_text('정관')
    desktop.get_by_role('button', name='듣던 사주 풀이로 돌아가기').click()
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
    expect(intake.get_by_role('combobox', name='달력')).to_have_value('solar')
    intake.get_by_role('combobox', name='살펴볼 운').select_option('love')
    entry.fill('950230')
    intake.get_by_role('button', name='다음').click()
    expect(intake.get_by_role('alert')).to_have_text('실제 달력에 있는 날짜를 입력해 주세요.')
    entry.fill('950516')
    birth_time.fill('오후 2시 30분')
    birth_time.press('Tab')
    expect(entry).to_have_value('1995.05.16')
    expect(birth_time).to_have_value('14.30')
    shot(mobile, 'saju-birth-mobile')
    intake.get_by_role('button', name='다음').click()
    width_check(mobile)
    mobile.get_by_role('textbox', name='옥황상제에게 물어보기 (선택)').fill('제가 먼저 선톡해도 될까요?')
    mobile.get_by_role('button', name='사주 풀이 보기').click()
    chapter(mobile, '연애 스타일', 1, 4)
    initial_answer = mobile.get_by_role('region', name='처음에 남긴 질문에 대한 답변')
    expect(initial_answer).to_contain_text('답을 재촉하지 않는')
    expect(initial_answer.locator('.caption-line strong')).to_have_text(['옥황상제'])
    mobile.get_by_text('내 사주 글자와 오행', exact=True).click()
    expect(mobile.get_by_label('오행별 겉글자 개수').locator('li')).to_have_count(5)
    expect(mobile.locator('.show-scenario')).to_contain_text('친구한테 보낼 답장')
    expect(mobile.get_by_role('region', name='사주 풀이')).to_contain_text('정미(丁未)')
    expect(mobile.get_by_role('region', name='사주 풀이').get_by_text('호감이 깊어질수록', exact=False)).to_be_visible()
    expect(mobile.get_by_text('일상에 적용하기', exact=True)).to_have_count(0)
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('辛巳')
    expect(mobile.get_by_label('사주 네 기둥')).to_contain_text('丁未')
    caption(mobile, '그냥 같이 커피 마시자고 해.')
    expect(mobile.locator('.show-panel > .caption-dialogue .caption-line strong')).to_have_text(['염라대왕'])
    expect(mobile.get_by_role('button', name='두 사람의 의견 듣기')).to_have_count(0)
    assert mobile.url == BASE
    shot(mobile, 'talkshow-love-mobile')

    mobile.get_by_role('button', name='옥황상제에게 질문').click()
    expect(mobile.get_by_role('textbox', name='궁금한 점')).to_be_focused()
    type_answer(mobile, '제가 먼저 선톡해도 될까요?')
    answer = mobile.get_by_role('region', name='질문에 대한 답변', exact=True)
    expect(answer).to_contain_text('답을 재촉하지 않는')
    expect(answer).to_be_focused()
    expect(answer.locator('.caption-line strong')).to_have_text(['옥황상제'])
    expect(mobile.locator('.hero')).to_have_attribute('data-host', 'jade')
    type_answer(mobile, '답장이 없으면 어떡하죠?')
    expect(answer).to_contain_text('답장이 없을 때')
    expect(answer).to_contain_text('답장이 없으면 어떡하죠?')
    type_answer(mobile, '왜요?')
    expect(answer).to_contain_text('확인된 사실')
    expect(answer.locator('.caption-reply')).to_contain_text('왜요?')
    shot(mobile, 'talkshow-question-mobile')
    mobile.get_by_role('button', name='듣던 사주 풀이로 돌아가기').click()
    expect(answer).to_have_count(0)
    chapter(mobile, '연애 스타일', 1, 4)
    expect(mobile.locator('.show-panel > .caption-dialogue .caption-line strong')).to_have_text(['염라대왕'])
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
    expect(result.get_by_role('region', name='사주 풀이').first).to_contain_text('정미(丁未)')
    expect(result.get_by_role('region', name='사주 풀이').first).to_contain_text('호감이 깊어질수록')
    expect(result.get_by_text('일상에 적용하기', exact=True)).to_have_count(0)
    expect(result.get_by_role('region', name='사주 풀이')).to_have_count(4)
    result.get_by_role('button', name='목차').click()
    result.get_by_role('button', name='잘 맞는 유형').click()
    expect(result.get_by_role('heading', name='잘 맞는 유형')).to_be_in_viewport()
    shot(mobile, 'saju-result-mobile')
    expect(result.get_by_role('button', name='상담 보관함')).to_have_count(0)
    assert mobile.evaluate("localStorage.getItem('heaven-underworld.archive.v1') === null")

    mobile.set_viewport_size({'width': 320, 'height': 640})
    mobile.goto(BASE)
    expect(mobile.get_by_role('button', name='사주 입력하기')).to_be_in_viewport()
    begin(mobile, 'wealth', '950516')
    chapter(mobile, '소비 성향', 1, 3)
    expect(mobile.locator('.show-scenario')).to_contain_text('장바구니')
    expect(mobile.get_by_role('region', name='사주 풀이')).to_contain_text('편재(偏財)')
    mobile.get_by_text('내 사주 글자와 오행', exact=True).click()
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
    intake = start(desktop)
    own_birth = intake.get_by_role('group', name='내 출생 정보')
    intake.get_by_role('combobox', name='살펴볼 운').select_option('compatibility')
    own_birth.get_by_role('textbox', name='생년월일').fill('2024년 11월 3일 오전 한 시 반')
    own_birth.get_by_text('출생 지역 ·', exact=False).click()
    own_birth.get_by_role('combobox', name='출생 지역과 시간대').select_option('America/Los_Angeles')
    intake.get_by_role('checkbox', name='동의한 상대의 출생 정보도 함께 볼게요.').check()
    intake.get_by_role('textbox', name='상대 생년월일').fill('음력 1997년 8월 15일')
    intake.get_by_role('button', name='다음').click()
    desktop.get_by_role('textbox', name='옥황상제에게 물어보기 (선택)').fill('이 문장은 건너뜁니다.')
    desktop.get_by_role('button', name='질문 없이 보기').click()
    expect(desktop.get_by_role('alert')).to_contain_text('같은 시각이 두 번')
    own_birth.get_by_role('combobox', name='같은 시각 중 어느 쪽이었나요?').select_option('unknown')
    intake.get_by_role('button', name='다음').click()
    desktop.get_by_role('button', name='질문 없이 보기').click()
    expect(desktop.get_by_role('region', name='처음에 남긴 질문에 대한 답변')).to_have_count(0)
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
