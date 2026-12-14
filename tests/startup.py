from pathlib import Path
from playwright.sync_api import sync_playwright

url = 'https://telepuz.test/Telepuz/'
html = Path('index.html').read_text()
sdk = Path('vendor/supabase-2.49.4.js').read_text()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def open_page(script, stall=False):
        page = browser.new_page(viewport={'width':375, 'height':750}, service_workers='block')
        page.set_default_timeout(4000)
        page.route('**/*',lambda r:r.abort())
        page.route(url+'*',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
        def library(r):
            if stall:
                return
            if script is None:
                r.abort()
            else:
                r.fulfill(status=200,content_type='application/javascript',body=script)
        page.route(url+'vendor/supabase-2.49.4.js',library)
        page.goto(url,wait_until='commit')
        return page
    page=open_page(sdk)
    page.get_by_text('Вход в Telepuz',exact=True).wait_for()
    page.locator('#splash').wait_for(state='detached')
    assert not page.locator('#boot-recovery').count()
    page.close()
    print('Local SDK loads with all other network requests blocked')

    page=open_page(None)
    page.get_by_role('button',name='Повторить',exact=True).wait_for()
    page.route(url+'vendor/supabase-2.49.4.js',lambda r:r.fulfill(content_type='application/javascript',body=sdk))
    page.get_by_role('button',name='Повторить',exact=True).click()
    page.get_by_text('Вход в Telepuz',exact=True).wait_for()
    page.close()
    print('Failed SDK and user retry passed')

    pending='new Promise(()=>{})'
    page=open_page('window.supabase={createClient:()=>({auth:{onAuthStateChange(){},getSession:()=>'+pending+'}})}')
    page.get_by_role('button',name='Повторить',exact=True).wait_for(timeout=12500)
    assert not page.locator('#splash').count()
    assert 'AUTH' in page.locator('#boot-recovery small').inner_text()
    page.get_by_text('К экрану входа').click()
    page.get_by_text('Вход в Telepuz',exact=True).wait_for()
    page.close()
    print('Stalled session timeout and fallback passed')

    slow="""window.supabase={createClient:()=>({
        auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:'demo'}}}})},
        from(table){return new Proxy({}, {get:(t,k)=>k==='then'?undefined:
          k==='maybeSingle'?async()=>({data:{id:'demo',name:'Test'}}):
          k==='limit'?()=>new Promise(()=>{}):()=>this.from(table)})}
    })}"""
    page=open_page(slow)
    page.get_by_text('Загружаем чаты…').wait_for()
    assert not page.locator('#splash').count()
    page.locator('#screen button',has_text='Повторить').wait_for(timeout=12500)
    page.close()
    print('Stalled chat list does not hold the splash')

    # Synthetic expired session, real bundled client. No real accounts or outbound requests.
    seed = """localStorage.setItem('sb-wtphdkargxwapqhiktxt-auth-token',JSON.stringify({
      access_token:'expired',refresh_token:'fixture',expires_at:1,user:{id:'demo'}
    }));"""
    page=browser.new_page(service_workers='block')
    page.set_default_timeout(6000)
    page.route('**/*',lambda r:r.abort())
    page.route(url,lambda r:r.fulfill(content_type='text/html',body=html))
    page.route(url+'vendor/supabase-2.49.4.js',lambda r:r.fulfill(content_type='application/javascript',body=seed+sdk))
    refresh=[]
    def token(r):
        refresh.append(1)
        if len(refresh)==1:
            r.abort()
        else:
            r.fulfill(json={'access_token':'fresh','expires_in':3600,'refresh_token':'fixture2','token_type':'bearer','user':{'id':'demo'}})
    page.route('**/auth/v1/token*',token)
    requests=[]
    def profile(r):
        requests.append(1)
        if len(requests)==1:
            r.fulfill(status=503,json={'message':'Unavailable'})
        else:
            r.fulfill(json=[{'id':'demo','name':'Test','banned':False}])
    page.route('**/rest/v1/profiles*',profile)
    page.route('**/rest/v1/messages*',lambda r:r.fulfill(json=[]))
    page.route('**/rest/v1/stories*',lambda r:r.fulfill(json=[]))
    page.goto(url)
    page.locator('#boot-recovery').wait_for()
    assert 'PROFILE' in page.locator('#boot-recovery small').inner_text()
    assert len(refresh)==2
    page.evaluate("window.dispatchEvent(new Event('online'))")
    page.get_by_text('Нет переписок.',exact=False).wait_for()
    assert not page.locator('#boot-recovery').count() and len(refresh)==2
    page.close()
    print('Saved session, interrupted refresh and profile recovery passed')

    page=open_page(None,stall=True)
    page.get_by_role('button',name='Повторить',exact=True).wait_for(timeout=12500)
    assert not page.locator('#splash').count()
    page.close()
    page=open_page(sdk)
    page.route('**/auth/v1/settings*',lambda r:r.fulfill(json={'external':{'phone':False}}))
    def press(name):
        page.get_by_role('button',name=name,exact=True).click()
    press('📱 Войти или зарегистрироваться по телефону')
    page.get_by_text('Отправка SMS отключена.',exact=False).wait_for()
    phone=page.get_by_label('Номер телефона')
    assert not phone.is_visible()
    page.route('**/auth/v1/settings*',lambda r:r.fulfill(json={'external':{'phone':True},'disable_signup':False}))
    press('Проверить ещё раз')
    attempts=[]
    def otp(r):
        attempts.append(r.request.post_data_json)
        r.fulfill(json={})
    page.route('**/auth/v1/otp*',otp)
    phone.fill('123')
    press('Получить SMS-код')
    assert not attempts
    phone.fill('8 (900) 123-45-67')
    press('Получить SMS-код')
    code=page.get_by_label('Код из SMS')
    code.wait_for()
    assert len(attempts)==1 and attempts[0]['phone']=='+79001234567' and attempts[0]['create_user'] and attempts[0]['channel']=='sms'
    assert page.get_by_role('button',name='Запросить код через').is_disabled()
    page.route('**/auth/v1/verify*',lambda r:r.fulfill(status=403,json={'code':'otp_expired','message':'invalid'}))
    code.fill('111111')
    press('Подтвердить код')
    page.get_by_text('Неверный или просроченный код.',exact=False).wait_for()
    def verify(r):
        data=r.request.post_data_json
        assert data['phone']=='+79001234567' and data['type']=='sms' and data['token']=='012345'
        r.fulfill(json={'access_token':'fresh','expires_in':3600,'refresh_token':'fixture2','token_type':'bearer','user':{'id':'demo','phone':'79001234567'}})
    page.route('**/auth/v1/verify*',verify)
    page.route('**/rest/v1/profiles*',lambda r:r.fulfill(json=[]))
    code.fill('012345')
    press('Подтвердить код')
    page.get_by_role('button',name='Создать профиль',exact=True).wait_for()
    page.close()
    print('Phone availability, validation, cooldown, SMS verification and profile setup passed')
    page=open_page(sdk)
    press('Войти через Telegram')
    assert page.get_by_role('link',name='Открыть @TelepuzOfficialBot').get_attribute('href')=='https://t.me/TelepuzOfficialBot?start=login'
    page.get_by_label('Номер Telegram').fill('8 900 123 45 67')
    tgcode=page.get_by_label('Код из Telegram')
    tgcode.fill('123')
    press('Подтвердить и войти')
    page.get_by_text('Проверьте код из 12 символов.').wait_for()
    def exchange(r):
        data=r.request.post_data_json
        assert data['phone']=='+79001234567' and data['action']=='verify'
        r.fulfill(json={'token_hash':'fixture'} if data['code']=='ABCDE2345678' else {'error':'invalid'})
    page.route('**/functions/v1/telegram-login',exchange)
    tgcode.fill('ZZZZZZZZZZZZ')
    press('Подтвердить и войти')
    page.get_by_text('Проверьте номер и код.',exact=False).wait_for()
    def login(r):
        data=r.request.post_data_json
        assert data['token_hash']=='fixture' and data['type']=='email'
        r.fulfill(json={'access_token':'fresh','expires_in':3600,'refresh_token':'fixture2','token_type':'bearer','user':{'id':'demo'}})
    page.route('**/auth/v1/verify*',login)
    page.route('**/rest/v1/profiles*',lambda r:r.fulfill(json=[]))
    tgcode.fill('abcde2 345678')
    press('Подтвердить и войти')
    page.get_by_role('button',name='Создать профиль',exact=True).wait_for()
    page.close()
    print('Telegram sign-in form and token exchange passed')
    browser.close()
    print('Stalled script timeout passed')
