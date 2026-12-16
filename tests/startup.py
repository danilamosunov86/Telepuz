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
    # Exercise the production player with a synthetic encrypted video.
    page=browser.new_page(viewport={'width':375,'height':750})
    page.set_default_timeout(10000)
    page.route(url,lambda r:r.fulfill(content_type='text/html',body='<body></body>'))
    page.goto(url)
    player=html.split('// intro016 begin')[1].split('// intro016 end')[0]
    page.evaluate("""async () => {
      const me={id:'demo'},peer=null,tab=0,activeCall=null;
      function el(t,s,c){let e=document.createElement(t);e.textContent=s;e.className=c||'';return e}
      function button(t,f){let e=el('button',t);e.onclick=f;return e}
      const raw=crypto.getRandomValues(new Uint8Array(32)), iv=new Uint8Array(12);
      const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);
      const input=Uint8Array.from(atob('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'),c=>c.charCodeAt(0));
      const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,input);
      window.fetch=async()=>new Response(new Blob([iv,data]));
      let seen=false;
      const api={rpc:async(_,q)=>({data:seen?null:q.claim?(seen=true,'ok'):btoa(String.fromCharCode(...raw))})};
      const native=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){return this.muted?native.call(this):Promise.reject(new DOMException('blocked','NotAllowedError'))};
    """+player+"""
      window.revisit=async()=>{introUser='';await showIntro(me.id)};
      await showIntro(me.id);
    }""")
    page.wait_for_function("document.querySelector('video')?.currentTime>0.2")
    assert page.locator('video').evaluate('v=>v.muted')
    page.keyboard.press('Escape')
    page.locator('video').evaluate('v=>v.pause()')
    page.wait_for_timeout(1200)
    assert page.locator('dialog button').last.is_disabled()
    page.locator('video').evaluate('v=>v.play()')
    page.get_by_text('Закрыть',exact=True).wait_for()
    assert page.locator('video').evaluate('v=>v.currentTime>=5')
    page.get_by_text('Закрыть',exact=True).click()
    page.evaluate('revisit()')
    assert not page.locator('dialog').count()
    page.close()
    print('Intro playback, muted fallback and dismissal passed')
    compact="""window.supabase={createClient:()=>({
        auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:'demo'}}}})},
        rpc:async n=>n==='telepuz_inbox'?{data:[{id:'other',name:'Никита',preview:'Чаты доступны'}]}:{data:null},
        from(table){return new Proxy({}, {get:(t,k)=>k==='then'?(resolve=>{}):
          k==='maybeSingle'?async()=>({data:{id:'demo',name:'Test'}}):()=>this.from(table)})}
    })}"""
    page=open_page(compact)
    page.get_by_text('Чаты доступны',exact=True).wait_for()
    assert not page.locator('#splash').count()
    page.close()
    print('Inbox renders without waiting for avatars or stories')

    flaky=compact.replace("async()=>({data:{id:'demo',name:'Test'}})","async()=>window.recovered?{data:{id:'demo',name:'Test'}}:(window.recovered=true,{error:{message:'network'},status:0})")
    page=open_page(flaky)
    page.locator('#boot-recovery').wait_for()
    page.get_by_text('Чаты доступны',exact=True).wait_for(timeout=8000)
    assert not page.locator('#boot-recovery').count()
    page.close()
    print('Automatic profile recovery without online event passed')

    # Only the first server response arrives. Stall all remaining requests.
    page=browser.new_page(viewport={'width':375,'height':750},service_workers='block')
    page.set_default_timeout(6500)
    page.route('**/*',lambda r:r.abort())
    page.route(url,lambda r:r.fulfill(content_type='text/html',body=html))
    page.route(url+'vendor/supabase-2.49.4.js',lambda r:r.fulfill(content_type='application/javascript',body=seed.replace('expires_at:1','expires_at:4102444800')+sdk))
    starts=[]
    def combined(r):
        starts.append(r.request.method)
        r.fulfill(json={'profile':{'id':'demo','name':'Test','banned':False},'dialogs':[{'id':'other','name':'Друг','preview':'Первый ответ','head_admin':True,'admin':True}]})
    page.route('**/rest/v1/rpc/telepuz_start_chats*',combined)
    page.goto(url)
    page.get_by_text('Первый ответ',exact=True).wait_for()
    assert starts==['GET']
    page.evaluate('()=>render()')
    page.get_by_text('Первый ответ',exact=True).wait_for()
    page.get_by_text('Показан последний список.',exact=False).wait_for()
    assert page.get_by_text('Первый ответ',exact=True).is_visible()
    page.close()
    print('Single request startup and retained inbox during outage passed')

    import http.server, threading
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    ctx=browser.new_context()
    page=ctx.new_page()
    page.set_default_timeout(10000)
    page.route('https://**/*',lambda r:r.abort())
    page.goto('http://127.0.0.1:'+str(server.server_port)+'/',wait_until='domcontentloaded')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    ctx.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    page.get_by_text('Вход в Telepuz',exact=True).wait_for()
    assert page.evaluate("async()=> (await (await caches.open('telepuz-shell-0.16.2')).keys()).length") == 2
    ctx.close()
    server.shutdown()
    print('Offline shell and SDK loaded without caching user data')
    browser.close()
    print('Stalled script timeout passed')
