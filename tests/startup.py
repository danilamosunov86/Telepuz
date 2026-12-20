from pathlib import Path
from playwright.sync_api import sync_playwright

url = 'https://telepuz.test/Telepuz/'
html = Path('index.html').read_text()
assert '<div id="splash" role="status" aria-live="polite">' in html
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

    movie=browser.new_page(viewport={'width':375,'height':750},service_workers='block')
    movie.set_default_timeout(10000)
    movie.route('**/*',lambda r:r.abort())
    movie.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body=html))
    movie.route(url+'vendor/supabase-2.49.4.js',lambda r:r.fulfill(content_type='application/javascript',body=sdk))
    movie.route(url+'Telepuz-0.20.0.mp4',lambda r:r.fulfill(content_type='video/mp4',path='Telepuz-0.20.0.mp4'))
    movie.goto(url)
    overlay=movie.locator('#winter-film')
    overlay.wait_for(state='visible')
    assert overlay.locator('button').last.is_disabled()
    movie.get_by_role('button',name='Закрыть',exact=True).wait_for()
    assert overlay.locator('video').evaluate('v=>v.currentTime')>=5
    movie.get_by_role('button',name='Закрыть',exact=True).click()
    movie.reload()
    movie.get_by_text('Вход в Telepuz',exact=True).wait_for()
    movie.wait_for_timeout(700)
    assert not overlay.count()
    movie.close()
    print('Winter film playback, five second gate and one-time display passed')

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

    game=open_page(compact)
    game.get_by_text('Чаты доступны',exact=True).wait_for()
    game.evaluate("""()=>{
      const rpc=api.rpc.bind(api);
      let wallet={state:'idle',rid:'1',balance:100,history:[],x:100,code:'ok'};
      api.rpc=(name,p)=>name!=='snow_crash'?rpc(name,p):{abortSignal:async()=>{
        if(p.cmd==='start'){
          if(p.amount>wallet.balance)return {data:{...wallet,code:'funds'}};
          wallet={...wallet,state:'live',balance:wallet.balance-p.amount,stake:p.amount,goal:p.goal,elapsed:0};
        }
        if(p.cmd==='cash')wallet={...wallet,state:'won',balance:115,paid:35,x:175,history:[{stake:20,x:175,paid:35}]};
        return {data:wallet}
      }};
    }""")
    game.get_by_role('button',name='Игры',exact=True).click()
    stake=game.locator('.crash input').first
    go=game.locator('.crash .go')
    stake.fill('9')
    go.click()
    game.get_by_text('Введите целую ставку',exact=False).wait_for()
    stake.fill('20')
    go.click()
    game.locator('.crash[data-state=live]').wait_for()
    go.click()
    game.get_by_text('Забрали 35',exact=False).wait_for()
    assert game.locator('.crash').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
    stake.fill('500')
    go.click()
    game.get_by_text('Пополнение игровых снежков',exact=True).wait_for()
    game.get_by_text('К игре',exact=True).click()
    game.locator('.crash canvas').wait_for()
    game.evaluate("""()=>{
      api.channel=()=>({on(type,config,cb){window.pushSnow=cb;return this},subscribe(cb){cb('SUBSCRIBED')}});
      const rpc=api.rpc;
      api.rpc=(name,p)=>name==='snow_crash'?{abortSignal:()=>new Promise(()=>{})}:rpc(name,p);
    }""")
    game.get_by_role('button',name='Инфо',exact=True).click()
    assert game.locator('.snow-info strong').inner_text()=='❄ 115'
    game.evaluate("""()=>{
      pushSnow({new:{owner:me.id,balance:95,revision:8,live:true}});
      pushSnow({new:{owner:me.id,balance:100,revision:7,live:false}});
      pushSnow({new:{owner:'different',balance:900,revision:9,live:false}});
    }""")
    assert game.locator('.snow-info strong').inner_text()=='❄ 95'
    game.evaluate("pushSnow({new:{owner:me.id,balance:130,revision:9,live:false}})")
    assert game.locator('.snow-info strong').inner_text()=='❄ 130'
    print('Immediate Info balance, live updates and stale account isolation passed')
    game.get_by_text('▶ Ролики',exact=True).wait_for()
    game.evaluate("""()=>{
      const rpc=api.rpc.bind(api);
      window.grants=[];
      api.rpc=async(name,p)=>{
        if(name!=='admin_snow')return rpc(name,p);
        if(p.quantity){
          grants.push(p.request_id);
          if(grants.length===1)throw Error('offline');
        }
        return {data:{owner:me.id,balance:p.quantity?155:130,revision:p.quantity?10:9,live:false}};
      };
      snowAdmin(document.getElementById('screen'),me);
    }""")
    game.on('dialog',lambda dialog:dialog.accept())
    game.get_by_label('Количество снежков Crash').fill('25')
    game.get_by_role('button',name='Начислить снежки Crash',exact=True).click()
    game.get_by_role('button',name='Проверить начисление +25',exact=True).click()
    game.get_by_text('Начислено 25 снежков Crash',exact=False).wait_for()
    assert game.evaluate('grants.length===2 && grants[0]===grants[1] && !!grants[0]')
    assert game.locator('.snow-info strong').inner_text()=='❄ 155'
    print('Crash admin credit, retry identity and Info sync passed')
    game.evaluate("""()=>{
      const rpc=api.rpc.bind(api);
      window.swaps=[];
      let balance=155,flakes=5,revision=10;
      api.rpc=(name,p)=>{
        if(name!=='exchange_snow'&&name!=='snow_crash')return rpc(name,p);
        return {abortSignal:async()=>{
          if(name==='exchange_snow'){
            if(!swaps.includes(p.request_id)){
              const n=p.to_game?p.quantity:-p.quantity;
              balance+=n;flakes-=n;revision++;
            }
            swaps.push(p.request_id);
            if(swaps.length===1)throw Error('offline');
          }
          return {data:{code:'ok',owner:me.id,balance,flakes,revision,state:'idle'}};
        }};
      };
    }""")
    game.get_by_role('button',name='Обмен',exact=True).click()
    swap=game.locator('#exchange-snow')
    qty=swap.get_by_placeholder('Количество')
    confirm=swap.get_by_role('button',name='Обменять',exact=True)
    qty.fill('156')
    assert confirm.is_disabled()
    qty.fill('20')
    confirm.click()
    swap.get_by_text('Проверить обмен',exact=True).click()
    swap.get_by_text('Зачислено 20 на баланс профиля.',exact=False).wait_for()
    assert game.evaluate('me.bubbles===25 && swaps[0]===swaps[1] && snowSnapshot.balance===135')
    swap.locator('.swap-direction').click()
    qty.fill('20')
    confirm.click()
    swap.get_by_text('Зачислено 20 на баланс Crash.',exact=False).wait_for()
    assert game.evaluate('me.bubbles===5 && snowSnapshot.balance===155')
    print('Exchange in both directions, insufficient funds and lost response passed')
    game.close()
    print('Crash mobile game, bet limit, payout, refill navigation and reels passed')

    w=open_page(compact)
    w.get_by_text('Чаты доступны',exact=True).wait_for()
    w.on('dialog',lambda dialog:dialog.accept())
    w.evaluate("""()=>{
      const rpc=api.rpc.bind(api);
      const state={flakes:100,rewards:[5,10,15,20,25,30,50],day:1,claimed:false,gifts:[],catalog:[{sku:'star',title:'Полярная звезда',edition:5000,issued:0,price:10}]};
      api.from=()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{id:'friend',name:'Друг',username:'friend'}})};return q};
      window.operations=[];
      const mockWinter=async(name,p)=>{
        if(name!=='winter')return rpc(name,p);
        if(p.cmd==='wallet')return {data:state};
        if(p.cmd==='history')return {data:[{kind:'Перевод',unit:'flakes',delta:-15,remaining:90,detail:'Для @friend',created:new Date().toISOString(),id:1}]};
        operations.push(p.cmd);
        if(p.cmd==='daily'){state.claimed=true;state.flakes+=5}
        if(p.cmd==='buy')state.gifts=[{id:'one',sku:'star',serial:1,shown:false}];
        if(p.cmd==='display')state.gifts[0].shown=true;
        return {data:{message:'Готово'}};
      }
      api.rpc=(name,p)=>name==='winter'?{abortSignal:()=>mockWinter(name,p)}:rpc(name,p);
    }""")
    w.evaluate("""()=>{const old=api.rpc;window.wall=[];api.rpc=(n,p)=>{if(n!=='telepuz_social20')return old(n,p);if(p.op==='post')wall.push({uid:me.id,body:p.a.body,created:new Date(),id:1,likes:0,replies:0,name:'Test'});return {data:{items:wall}}}}""")
    w.locator('#nav').get_by_role('button',name='Лента',exact=True).click()
    w.get_by_placeholder('Что нового?').fill('Новая запись 20')
    w.get_by_role('button',name='Опубликовать',exact=True).click()
    w.get_by_text('Новая запись 20',exact=True).wait_for()
    w.get_by_role('button',name='♡ 0',exact=True).click()
    w.get_by_text('♥ 1',exact=True).wait_for()
    w.locator('#nav').get_by_role('button',name='Профиль',exact=True).click()
    w.get_by_role('button',name='❄ Кошелёк и подарки',exact=True).click()
    wallet=w.locator('#winter-wallet')
    def tap(name):
        wallet.get_by_role('button',name=name,exact=True).click()
    tap('Забрать +5 ❄')
    wallet.get_by_text('Сегодня получено ✓',exact=True).wait_for()
    wallet.get_by_placeholder('Введите код').fill('TEST17')
    tap('Активировать')
    w.wait_for_function("operations.includes('redeem')")
    tap('Перевод')
    wallet.get_by_placeholder('@username').fill('friend')
    wallet.get_by_placeholder('От 1 до 1 000 000').fill('15')
    tap('Перевести снежинки')
    wallet.get_by_text('Для @friend',exact=True).wait_for()
    tap('Подарки')
    wallet.locator('input').fill('')
    tap('Купить · 10 ❄')
    tap('В профиль')
    wallet.get_by_role('button',name='Скрыть',exact=True).wait_for()
    assert wallet.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
    assert w.evaluate("operations.join(',')")== 'daily,redeem,send,buy,display'
    tap('Закрыть')
    w.evaluate("""()=>{
      api.functions={invoke:async(n,p)=>{
        if(n!=='telegram-login')throw Error('wrong endpoint');
        if(p.body.action==='stars_status')return {data:{ok:true}};
        if(p.body.action==='stars_invoice'&&p.body.price===100)return {data:{url:'https://t.me/$test',price:100,amount:110,order:'sample'}};
        throw Error('unexpected package')
      }};
    }""")
    w.get_by_role('button',name='💎 Магазин доната',exact=True).click()
    w.get_by_role('button',name='110 ❄ за 100 ⭐',exact=True).click()
    create=w.get_by_role('button',name='Создать счёт',exact=True)
    assert create.is_disabled()
    w.get_by_label('Принимаю условия покупки').check()
    create.click()
    assert w.get_by_role('link',name='Оплатить 100 ⭐ в Telegram ↗').get_attribute('href')=='https://t.me/$test'
    assert w.evaluate("operations.join(',')")== 'daily,redeem,send,buy,display'
    print('Stars checkout and consent passed')
    w.evaluate("""()=>{me={...me,id:'db28fab9-cb0c-4407-861a-0c1e0b348e59',admin:true};
      const totals=Object.fromEntries(['day','week','month','all'].map(k=>[k,{gross:100,refunds:50}]));
      api.functions={invoke:async(n,p)=>{const a=p.body; operations.push(a.action);return {data:a.action==='report'?{balance:120,totals,spent:0,payments:[],gifts:[],items:[{sku:'gift:5',title:'Gift',price:15}]}:a.action==='lookup'?{label:'QA'}:{state:'sent'}}}};
      return treasury()
    }""")
    w.get_by_text('Баланс бота · 120 ⭐',exact=True).wait_for()
    w.get_by_placeholder('Telegram ID').fill('12345')
    w.get_by_role('button',name='Проверить получателя').click()
    w.get_by_role('button',name='Выдать за 15 ⭐').click()
    w.get_by_text('Отправлено',exact=True).wait_for()
    assert w.evaluate("operations.filter(x=>x==='send').length")==2
    print('Treasury preview and confirmation passed')
    w.close()
    print('Wallet mobile flow, rewards, codes, transfers, gifts, profile and history passed')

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
    assert page.evaluate("async()=> (await (await caches.open('telepuz-shell-0.21.0')).keys()).length") == 2
    ctx.close()
    server.shutdown()
    print('Offline shell and SDK loaded without caching user data')
    browser.close()
    print('Stalled script timeout passed')


    # Isolated Beta UI, no network or production sessions.
    browser = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    calls19={}
    signals19=[]
    page = browser.new_page(viewport={'width':360,'height':760})
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    role='owner'
    photos={}
    def preview(r):
        path = r.request.url.split('?')[0]
        if path.startswith(url+'beta/'):
            f = Path('beta')/(path.split('/')[-1] or 'index.html')
            return r.fulfill(path=f)
        if path.endswith('supabase-2.49.4.js'):
            return r.fulfill(content_type='application/javascript',body='window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:"mock"}}})}})}')
        if path.endswith('/telepuz-beta18'):
            headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
            if r.request.method=='OPTIONS' or r.request.post_data_json['cmd']=='lock':
                return r.fulfill(headers=headers,json={})
            req=r.request.post_data_json
            identity='demo' if r.request.frame.page==page else ('second' if r.request.frame.page==other else 'third')
            if req['cmd']=='call19':
                args=req['args']
                if args['kind']=='join':
                    calls19[identity]=dict(uid=identity,conn=identity,video=args['video'])
                if args['kind']=='leave':
                    calls19.pop(identity,None)
                if args['kind']=='signal':
                    signals19.append(dict(id=len(signals19)+1,src=identity,dest=args['to'],payload=args['payload']))
                return r.fulfill(headers=headers,json=dict(connection=identity,peers=[v for k,v in calls19.items() if k!=identity],signals=[s for s in signals19 if s['dest']==identity and s['id']>args.get('since',0)]))
            if req['cmd']=='avatar':
                photos.clear()
                if req['args']['kind']=='set':
                    photos['rev']=req['args']['text']
                return r.fulfill(headers=headers,json={})
            if req['cmd']=='photos':
                return r.fulfill(headers=headers,json={'photos':photos})
            return r.fulfill(headers=headers,json=dict(id=identity,boss=role=='owner',rights=['moderate'] if role=='mod' else [],vip=True,stars=3000,snow=200,day='2026-12-17',holiday=True,people=[dict(id='demo',nick='tester',photoRev='rev' if photos else None,name='Test',creator=role=='owner',wallet=dict(stars=3000,snow=200) if role=='owner' else None,active=True,theme='night',badge='✦',frame='none'),dict(id='second',name='Guest',nick='guest',active=True,rights=[],warnings=0)],rooms=[dict(id=1,title='Общая беседа',owner='demo',kind='group')],room=1,catalog=[dict(id=1,title='Сова',emoji='🦉',price=50,cap=500,issued=0)],tasks=[0,0],devices=[],gifts=[dict(id=2,owner='demo',sku=1,serial=7)],messages=[dict(id=1,kind='poll',author='demo',body='Выбор',options=['Да','Нет'],counts={'1':1})]))
        r.abort()
    page.route('**/*',preview)
    page.goto(url+'beta/')
    def go20(section):
        if section in ['Чаты','Лента','Звонки','Игры','Профиль']:
            page.locator('nav').get_by_role('button',name=section,exact=True).click()
        else:
            page.get_by_role('button',name='Меню',exact=True).click()
            page.locator('dialog').get_by_role('button',name=section,exact=True).click()
    page.locator('.chat20').first.wait_for()
    assert page.locator('nav button').count()==5
    page.get_by_text('Личные',exact=True).click()
    assert not page.locator('.chat20').count()
    page.get_by_text('Все',exact=True).click()
    page.locator('.add20').click()
    page.locator('dialog').get_by_text('Закрыть').click()
    for section in ['Обзор','Лента','Звонки','Профиль','Чаты','Игры','Магазин','Зима','Premium','Защита','Админ-панель']:
        go20(section)
        if section=='Лента':
            page.locator('.composer20').click()
            page.locator('dialog').get_by_text('Закрыть').click()
            page.locator('main section').first.wait_for()
        if section=='Профиль': page.get_by_text('Изменить профиль',exact=True).click()
        if section=='Чаты': page.locator('.chat20').first.click()
        for label in {'Профиль':['Сохранить профиль'],'Чаты':['Звонок в беседе','Создать анонимный опрос','Таймер и отложенная отправка'],'Игры':['Зимняя рыбалка','Снежная дуэль'],'Магазин':['Выставить подарок'],'Зима':['Тайный Санта','Моя ёлка'],'Защита':['История входов']}.get(section,[]):
            el=(page.locator('summary').filter(has_text=label) if label=='Снежная дуэль' else page.get_by_text(label,exact=True))
            el.wait_for()
            if section!='Профиль': el.click()
        assert not errors, errors
        assert page.locator('main section').count() > 0, (section,page.locator('#toast').inner_text())
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), section
    def button(name):
        return page.locator('main').get_by_role('button',name=name,exact=True)
    button('Начислить').wait_for()
    page.get_by_placeholder('Поиск по имени или нику').fill('guest')
    button('Сохранить права').wait_for()
    page.get_by_text('Должность и выплаты',exact=True).click()
    button('Выплатить зарплату').wait_for()
    for name in ['Жалобы','Промокоды','Журнал','Участники']:
        button(name).click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name
        assert not page.locator('#toast').inner_text(), name
    for role in ['mod','tester']:
        page.reload()
        go20('Админ-панель' if role=='mod' else 'Обращения')
        assert not button('Начислить').count() and not button('Сохранить права').count()
        assert not button('Журнал').count() and not button('Промокоды').count()
        if role=='mod':
            button('Мут на час').wait_for()
        else:
            button('Отправить жалобу').wait_for()
            assert not page.get_by_text('Админ-панель',exact=True).count()
    assert not errors, errors
    go20('Обзор')
    sample=page.screenshot()
    button('Изменить фото').click()
    page.locator('dialog input[type=file]').set_input_files({'name':'test.png','mimeType':'image/png','buffer':sample})
    page.locator('dialog canvas').wait_for()
    page.locator('dialog input[type=range]').press('ArrowRight')
    page.get_by_role('button',name='Сохранить фото').click()
    page.locator('.photoButton img').wait_for()
    assert photos['rev'].startswith('/9j/') and len(photos['rev'])<=65536
    page.reload()
    go20('Профиль')
    page.locator('.photoButton img').wait_for()
    page.locator('.photoButton').click()
    page.once('dialog',lambda dialog:dialog.accept())
    page.get_by_role('button',name='Удалить фото').click()
    page.locator('dialog').wait_for(state='detached')
    page.locator('.photoButton img').wait_for(state='detached')
    assert not photos and not errors, errors
    other=browser.new_page(viewport={'width':375,'height':800})
    other.route('**/*',preview)
    other.on('pageerror',lambda err:errors.append(str(err)))
    other.goto(url+'beta/')
    audioPeer=browser.new_page(viewport={'width':360,'height':800})
    audioPeer.route('**/*',preview)
    audioPeer.on('pageerror',lambda err:errors.append(str(err)))
    audioPeer.goto(url+'beta/')
    for peer in [page,other,audioPeer]:
        peer.locator('nav').get_by_role('button',name='Чаты',exact=True).click()
        peer.locator('.chat20').first.click()
        peer.get_by_text('Звонок в беседе',exact=True).click()
        peer.get_by_role('button',name=('Голосовая комната' if peer==audioPeer else 'Видеозвонок'),exact=True).click()
        peer.locator('.peers19 video').first.wait_for(timeout=9000)
    for peer in [page,other,audioPeer]:
        peer.wait_for_function("""()=>{
          const media=Array.from(document.querySelectorAll('.peers19 video'));
          return media.length===3 && media.filter(m=>m.videoWidth>0).length===2 && media.every(m=>m.srcObject?.getAudioTracks()[0]?.readyState==='live')
        }""", timeout=30000)
        peer.evaluate("()=>window.localTracks=document.querySelector('.peers19 video').srcObject.getTracks()")
    for peer in [page,other,audioPeer]:
        peer.get_by_role('button',name='Выйти из звонка').click()
        peer.wait_for_function("()=>localTracks.every(t=>t.readyState==='ended')")
    assert not errors,errors
    print('Beta three-peer WebRTC video, voice and device release passed')
    print('Beta avatar crop, upload, reload and removal passed')
    print('Beta mobile navigation passed for creator, moderator and tester')
    browser.close()
