from playwright.sync_api import sync_playwright, expect
import os
import re

BASE=os.environ.get('ECL_TEST_URL', 'http://127.0.0.1:3000').rstrip('/')+'/'

def check_dol_relays(page,hit):
    reading=page.locator('#liveReading')
    clear='.livebar button:text-is("مسح المجسات")'
    operation=page.locator('#operationMode')
    start=page.locator('#start')
    motor=page.locator('#motor')
    indicators={relay:page.locator(f'[data-relay="{relay}"] .relay-indicator') for relay in ['KA1','KA2']}
    def expect_relays(active=None):
        for relay,indicator in indicators.items():
            expect(indicator).to_be_visible()
            expect(indicator).to_have_attribute('aria-label','الريليه ملتقط' if relay==active else 'الريليه مفصول')
    def measure_coil(relay):
        hit(f'[data-node="{relay}.13"]')
        hit(f'[data-node="{relay}.14"]')
        expect(reading).to_have_text('230.0 V')
    expect(operation).to_have_value('manual')
    expect_relays()
    hit('#schematic summary')
    page.locator('#schematic select').select_option('control')
    for node in ['SA1.24','B1.13','KA1.13']:
        hit(f'[data-pin="{node}"]')
        expect(page.locator(f'[data-node="{node}"]')).to_have_class(re.compile('schematic-target'))
    hit('#schematic summary')
    hit('#start')
    expect(motor).to_have_text(re.compile('RUN'))
    expect_relays('KA1')
    measure_coil('KA1')
    hit('#stopBtn')
    expect(motor).to_have_text(re.compile('STOP'))
    expect_relays()
    expect(reading).to_have_text('0.0 V')
    hit(clear)
    hit('#selectorKnob')
    expect(operation).to_have_value('off')
    hit('#selectorKnob')
    expect(operation).to_have_value('auto')
    expect(start).to_be_disabled()
    expect_relays()
    hit('#automaticDemand')
    expect(motor).to_have_text(re.compile('RUN'))
    expect_relays('KA2')
    measure_coil('KA2')
    hit('#automaticDemand')
    expect(motor).to_have_text(re.compile('STOP'))
    expect_relays()
    expect(reading).to_have_text('0.0 V')
    hit('#automaticDemand')
    expect(motor).to_have_text(re.compile('RUN'))
    operation.select_option('off')
    expect(start).to_be_disabled()
    expect(motor).to_have_text(re.compile('STOP'))
    expect_relays()
    expect(reading).to_have_text('0.0 V')
    hit(clear)
    hit('#automaticDemand')
    operation.select_option('manual')
    expect(start).to_be_enabled()

def check(browser,device):
    with browser:
        page=browser.new_page(**device)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def hit(s):
            n=page.locator(s)
            n.tap() if device else n.click()
        def open_assessment(profile):
            hit('#assessment summary')
            page.locator('[data-profile]').select_option(profile)
            hit('[data-begin]')
            expect(page.locator('#revealDiagnosis')).to_be_disabled()
        def select(keys):
            for key in keys:hit(f'#assessment input[value="{key}"]')
        def terminal_pair(a,b):hit(a);hit(b)
        def term(node):return '[data-node="'+node+'"]'
        def accept():
            hit('[data-submit]');expect(page.locator('[data-fix]')).to_be_visible()
            hit('[data-fix]');expect(page.locator('[data-feedback]')).to_contain_text('تم الإصلاح')
        page.goto(BASE,wait_until='domcontentloaded')
        check_dol_relays(page,hit)
        hit('#schematic summary')
        page.locator('#schematic select').select_option('power')
        hit('[data-pin="KM1.1L1"]')
        expect(page.locator(term('KM1.1L1'))).to_have_class(re.compile('schematic-target'))
        hit('#wireNumbers')
        assert page.locator('#photo .wire-identifier').count()>3
        open_assessment('multiple')
        select(['fuse','neutral'])
        hit('[data-submit]')
        expect(page.locator('[data-feedback]')).to_contain_text('قياسًا صالحًا')
        hit('#iso');page.locator('#quickMode').select_option('C')
        terminal_pair(term('FU1.1'),term('FU1.2'))
        expect(page.locator('#liveReading')).to_have_text('OL')
        hit('[data-submit]')
        expect(page.locator('[data-feedback]')).to_contain_text('كل سبب')
        hit('.livebar button:text-is("مسح المجسات")')
        terminal_pair(term('KM1.A2'),'[data-node="X1.N"][data-port=incoming]')
        expect(page.locator('#liveReading')).to_have_text('OL')
        accept()
        hit('#start');expect(page.locator('#motor')).to_have_text(re.compile('RUN'))
        hit('#stopBtn');expect(page.locator('[data-feedback]')).to_contain_text('تم التحقق من الإصلاح')
        hit('[data-finish]');expect(page.locator('#revealDiagnosis')).to_be_enabled()
        page.goto(BASE+'training.html?c=loop',wait_until='domcontentloaded')
        hit('#schematic summary');hit('[data-pin="AI.+"]')
        expect(page.locator(term('AI.+'))).to_have_class(re.compile('schematic-target'))
        open_assessment('complex')
        select(['shunt'])
        terminal_pair(term('AI.+'),term('AI.−'))
        expect(page.locator('#reading')).to_have_text('1.20 V DC')
        hit('[data-submit]')
        expect(page.locator('[data-feedback]')).to_contain_text('قياسًا ثانيًا')
        hit('#isolate')
        page.locator('#meterMode').select_option('R')
        terminal_pair(term('AI.+'),term('AI.−'))
        expect(page.locator('#reading')).to_have_text('100.0 Ω')
        accept()
        for n in ['0','100']:
            page.locator('input[type=range]').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input"))}',n)
        expect(page.locator('[data-feedback]')).to_contain_text('تم التحقق من الإصلاح')
        page.goto(BASE+'training.html?c=sensor',wait_until='domcontentloaded')
        page.clock.install()
        page.evaluate('Math.random=()=>0')
        open_assessment('intermittent')
        hit('[data-action=target]')
        terminal_pair(term('PLC.I0'),term('PLC.COM0'))
        expect(page.locator('#reading')).to_have_text('0.00 V DC')
        page.clock.fast_forward(4200)
        expect(page.locator('#reading')).to_have_text('24.00 V DC')
        page.clock.fast_forward(4200)
        expect(page.locator('#reading')).to_have_text('0.00 V DC')
        select(['signal']);accept()
        hit('[data-action=target]');hit('[data-action=target]')
        expect(page.locator('[data-feedback]')).to_contain_text('تم التحقق من الإصلاح')
        page.goto(BASE+'training.html?c=reverse',wait_until='domcontentloaded')
        assert page.locator('#cables [data-wire]').count()==page.locator('#wireList li').count()
        page.wait_for_function("""() => {
          const path = document.querySelector('#cables [data-from="X1.L3"][data-to="QF1.5L3"]');
          if (!path) return false;
          const terminal = document.querySelector('[data-node="X1.L3"]').getBoundingClientRect();
          const svg = path.ownerSVGElement.getBoundingClientRect();
          const center = path.getPointAtLength(0);
          const aboveTerminal = path.getPointAtLength(terminal.height / 2 + 4);
          return Math.abs(center.x + svg.left - (terminal.left + terminal.width / 2)) < 1
            && Math.abs(center.x - aboveTerminal.x) < 1
            && aboveTerminal.y + svg.top < terminal.top;
        }""")
        earth_trace=page.locator('#wireTrace option').filter(has_text='X1.PE → M1.PE')
        page.locator('#wireTrace').select_option(earth_trace.get_attribute('value'))
        expect(page.locator(term('X1.PE'))).to_have_attribute('data-wire-end','earth')
        expect(page.locator(term('M1.PE'))).to_have_attribute('data-wire-end','earth')
        assert page.locator('#cables [data-wire]').count()==page.locator('#wireList li').count()
        hit('#clearTrace')
        expect(page.locator('#traceStatus')).to_be_hidden()
        expect(page.locator('.door-panel #startForward')).to_be_visible()
        expect(page.locator('.door-panel #stop')).to_be_visible()
        expect(page.locator('.mounting-plate '+term('KF.A1'))).to_be_visible()
        for relay,other,start,direction in [
            ('KAF','KAR','#startForward','المحرك أمام'),
            ('KAR','KAF','#startReverse','المحرك عكس'),
        ]:
            card=page.locator(f'.mounting-plate [data-device="{relay}"]')
            mechanism=card.locator('.armature-indicator')
            expect(mechanism).to_be_visible()
            expect(mechanism).to_have_attribute('aria-label','القلب مفصول')
            hit(start)
            expect(page.locator('#status')).to_have_text(direction)
            expect(mechanism).to_have_attribute('aria-label','القلب ملتقط')
            expect(page.locator(f'[data-device="{other}"]')).to_have_attribute('data-on','false')
            terminal_pair(term(relay+'.A1'),term(relay+'.A2'))
            expect(page.locator('#reading')).to_have_text('230.0 V')
            hit('#stop')
            expect(mechanism).to_have_attribute('aria-label','القلب مفصول')
            expect(page.locator('#reading')).to_have_text('0.0 V')
            hit('#clear')
        hit('#cabinetDoor')
        expect(page.locator('.mounting-plate '+term('KF.A1'))).to_be_hidden()
        expect(page.locator('#startForward')).to_be_visible()
        hit('#schematic summary')
        page.locator('#schematic select').select_option('control')
        hit('[data-pin="KF.A1"]')
        expect(page.locator(term('KF.A1'))).to_have_class(re.compile('schematic-target'))
        assert not errors,errors
        print(('WebKit iPhone' if device else 'Chromium')+' assessment and schematic tracing passed',flush=True)
with sync_playwright() as p:
    chromium=os.environ.get('ECL_CHROMIUM')
    check(p.chromium.launch(executable_path=chromium,args=['--no-sandbox'] if chromium else []),{})
    check(p.webkit.launch(),p.devices['iPhone 13'])
