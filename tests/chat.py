from playwright.sync_api import sync_playwright
import re
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':375,'height':750},service_workers='block')
 page.set_default_timeout(3000)
 page.on('pageerror',lambda e: print('ERROR',e))
 page.route('**/*',lambda route:route.abort())
 html=re.sub('<script src=.*?</script>',"""<script>
 let rows=[{id:2,sender:'other',recipient:'user',body:'Привет!',created_at:new Date().toISOString(),read_at:'now'},{id:1,sender:'user',recipient:'other',body:'Хорошо',created_at:new Date().toISOString(),read_at:'now'}];
 window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},from(){let q=new Proxy({data:structuredClone(rows)},{get:(t,k)=>k==='then'||k==='error'?undefined:t[k]??(()=>q)});return q},rpc:async(n,p)=>{if(n==='edit_chat_message'){if(p.expected_body!==rows[1].body)throw Error('wrong');rows[1].body=p.new_body;rows[1].edited_at='now';return {data:'now'}}return {data:[]}}})}
 </script>""",open('index.html').read())
 page.route('https://telepuz.test/Telepuz/',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
 page.goto('https://telepuz.test/Telepuz/')
 page.wait_for_timeout(800)
 page.screenshot(path='launch.png')
 page.wait_for_timeout(800)
 download=page.locator('a.apk-download')
 assert download.is_visible() and download.get_attribute('download')=='Telepuz.apk'
 assert download.get_attribute('href')=='./downloads/Telepuz.apk'
 assert download.bounding_box()['width']<=375
 page.click('.apk-block summary')
 assert page.locator('.apk-block details p').first.is_visible()
 # Test the outgoing invitation without actually sharing or texting anyone.
 from urllib.parse import urlparse, parse_qs
 home='https://danilamosunov86.github.io/Telepuz/'
 page.evaluate("""async()=>{
   me={id:'user',name:'Я'};tab=1;peer=null;
   Object.defineProperties(navigator,{
     share:{value:async data=>{window.shared=data.url}},
     clipboard:{value:{writeText:async url=>{window.copied=url}}},
     contacts:{value:{select:async()=>[{name:['Test'],tel:['+79000000000']}]}}
   });
   await render();
 }""")
 link=page.locator('.invite-panel a').first
 assert link.inner_text()==home and link.get_attribute('href')==home
 page.get_by_text('↗ Пригласить по ссылке',exact=True).click()
 page.get_by_text('Копировать ссылку',exact=True).click()
 assert page.evaluate('window.shared')==page.evaluate('window.copied')==home
 page.get_by_text('＋ Из телефонной книги',exact=True).click()
 sms=page.locator('.invite-panel a[href^="sms:"]').get_attribute('href')
 assert parse_qs(urlparse(sms).query)['body']==['Присоединяйся к Telepuz! '+home]
 page.evaluate('()=>{tab=0}')
 print('Contacts invitation link, share, clipboard and SMS passed')
 page.evaluate("async()=>{me={id:'user',name:'Я'};peer={id:'other',name:'Никита',username:'nikita'};await render()}")
 page.locator('.composer > input').evaluate("el=>el.value='черновик'")
 assert page.locator('.edit-message').count()==1
 page.click('.edit-message')
 assert page.locator('dialog textarea').input_value()=='Хорошо'
 page.fill('dialog textarea','  ')
 assert page.locator('dialog button[type=submit]').is_disabled()
 page.fill('dialog textarea','Встречаемся в 18:00')
 page.screenshot(path='editing.png')
 page.click('dialog button[type=submit]')
 page.screenshot(path='chat.png')
 page.wait_for_selector('.edited')
 assert page.locator('.mine .chat-body').inner_text()=='Встречаемся в 18:00'
 assert page.locator('.composer > input').input_value()=='черновик'
 page.click('.edit-message')
 assert page.locator('dialog textarea').input_value()=='Встречаемся в 18:00'
 page.click('dialog button[type=button]')
 page.screenshot(path='chat.png')
 page.evaluate("""async()=>{
   peer=null;tab=3;betaReady=me.id;
   const before=api.from.bind(api);
   api.from=table=>{
     const prior=before(table);
     const query=new Proxy({}, {get:(t,k)=>{
       if(k==='maybeSingle')return async()=>({data:table==='messages'?{sender:'other'}:{id:'other',name:'Никита',username:'nikita'}});
       if(k==='then')return undefined;
       if(k==='data')return prior.data;
       if(k==='error')return undefined;
       return ()=>query;
     }});return query;
   };
   const rpc=api.rpc;window.saved={hidden:false};
   api.rpc=async(n,p)=>n==='beta_security_settings'?{data:Object.assign(window.saved,p.changes)}:rpc(n,p);
   await render();
 }""")
 page.get_by_text('Безопасность и конфиденциальность',exact=True).click()
 page.get_by_label('Режим конфиденциальности').check()
 page.wait_for_function('window.saved.hidden')
 page.get_by_label('Почта',exact=True).fill('test@example.com')
 page.get_by_text('Сохранить почту',exact=True).click()
 page.get_by_text('test@example.com · не подтверждена',exact=True).wait_for()
 page.evaluate("()=>securitySettings(true)")
 page.get_by_label('Истории',exact=True).uncheck()
 page.get_by_text('Сохранить',exact=True).click()
 page.wait_for_function("!betaOptions('user').story")
 page.evaluate("""async()=>{
    const rpc=api.rpc;
    api.rpc=async(n,p)=>n==='beta_device'?{data:true}:rpc(n,p);
    window.telepuzSync(false,null,true);
    await securitySettings(true);
 }""")
 page.get_by_label('Уведомления Android').check()
 page.get_by_text('Сохранить',exact=True).click()
 page.wait_for_function("betaOptions('user').android")
 assert page.evaluate("""()=>{const cfg=window.telepuzSync(true,null,true).cfg;
    return cfg.uid==='user' && cfg.ask && cfg.token.length===64 && !cfg.kinds.includes('story') && cfg.kinds.includes('message')}""")
 page.evaluate("()=>noticeToast('Никита','Новое сообщение',{uid:'user',actor:'other',kind:'message',item:'2'})")
 page.locator('.notice-card').click()
 page.wait_for_function("peer?.id==='other' && tab===0")
 page.locator('.composer').wait_for()
 page.evaluate("async()=>{peer=null;tab=3;await render();window.telepuzSync(true,{uid:'other',actor:'other',kind:'message',item:'2'})}")
 assert page.evaluate('peer===null')
 page.evaluate("()=>window.telepuzSync(true,{uid:'user',actor:'other',kind:'message',item:'2'})")
 page.wait_for_function("peer?.id==='other' && tab===0")
 print('Privacy, contact email, notification preferences, account guard and chat taps passed')
 page.evaluate("async()=>{appReg={update:async()=>{}};await checkAppUpdate(true)}")
 page.screenshot(path='update.png')
 page.click('.update-stage button')
 page.evaluate("()=>{updateStage('Устанавливаем обновление','Telepuz перезапустится автоматически.',true)}")
 page.screenshot(path='stage.png')
 page.evaluate("""async()=>{
    me={id:'db28fab9-cb0c-4407-861a-0c1e0b348e59',admin:true,banned:false};
    api.from=()=>{const q=new Proxy({},{get:(t,k)=>k==='single'?async()=>({data:me}):()=>q});return q};
    window.calls=[];window.botReady=false;
    document.getElementById('app-update')?.remove();
    const functions={invoke:async(name,{body})=>{
      if(body.action==='history')return {data:{ok:true,items:['telepuziks','TelepuzOfficial'].map(channel_username=>({channel_username,telegram_message_id:25,created_at:new Date(),status:'sent',body:'test'}))}};
      if(name==='telegram-check')return {data:{ok:true,message:'Бот может публиковать'}};
      if(name==='telegram-publish'&&body.get('channel')!=='TelepuzOfficial')throw Error('Wrong channel');
      if(name==='max-publish'&&body.has('channel'))throw Error('Wrong MAX payload');
      if(body.action==='check')return {data:{ok:window.botReady,title:'Telepuz'}};
      window.calls.push(name);return {data:{ok:true,status:'sent'}};
    }};
    Object.defineProperty(api,'functions',{value:functions,configurable:true});
    window.confirm=()=>true;
    window.telepuzSync(true,null);
    await telegramControl();
 }""")
 dest=page.get_by_label('Куда опубликовать')
 assert '@TelepuzOfficial' in dest.locator('option[value=telegram]').inner_text()
 assert page.get_by_text('Добавить бота в канал ↗',exact=True).get_attribute('href')=='https://t.me/TelepuzOfficialBot?startchannel&admin=post_messages'
 page.get_by_text('Проверить права бота в канале',exact=True).click()
 page.get_by_text('✓ Бот может публиковать',exact=True).wait_for()
 assert page.locator('a[href="https://t.me/telepuziks/25"]').count()==1
 assert page.locator('a[href="https://t.me/TelepuzOfficial/25"]').count()==1
 assert dest.input_value()=='telegram' and dest.locator('option[value=max]').is_disabled()
 editor=page.get_by_label('Текст публикации',exact=True)
 editor.fill('Новости Beta')
 page.locator('.admin-section').filter(has=editor).get_by_text('Поделиться текстом в MAX',exact=True).click()
 assert page.evaluate('window.telepuzSync(true,null).sharePost')=='Новости Beta'
 assert page.evaluate('window.calls')==[]
 page.get_by_text('Опубликовать',exact=True).click()
 page.wait_for_function('window.calls.length===1')
 assert page.evaluate('window.calls')==['telegram-publish']
 page.evaluate('window.botReady=true')
 page.get_by_text('Проверить подключение MAX',exact=True).click()
 dest.select_option('both')
 editor.fill('Тест двух каналов')
 page.get_by_text('Опубликовать',exact=True).click()
 page.wait_for_function('window.calls.length===3')
 assert page.evaluate('window.calls.slice(1)')==['telegram-publish','max-publish']
 print('MAX manual share, disabled bot, independent Telegram and dual dispatch passed')
 page.evaluate("""async()=>{tab=4;peer=null;chat=-1;await render()}""")
 group=page.locator('.official-channel')
 assert group.is_visible()
 assert not page.locator('.tp-community').count()
 assert group.get_by_text('@TelepuzOfficial',exact=True).get_attribute('href')=='https://t.me/TelepuzOfficial'
 assert page.locator('.official-channel').get_by_text('Перейти в канал',exact=True).is_visible()
 assert group.bounding_box()['width']<=375
 print('Telegram destination, bot check and historic links passed')
 print('OK')
 b.close()
