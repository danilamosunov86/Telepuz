from pathlib import Path
from playwright.sync_api import sync_playwright

url = 'https://telepuz.test/Telepuz/'
from shutil import which

with sync_playwright() as pw:
    # Isolated Beta UI, no network or production sessions.
    browser = pw.chromium.launch(executable_path=which('google-chrome') or which('chromium'), args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    calls19={}
    signals19=[]
    page = browser.new_page(viewport={'width':360,'height':760})
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    role='owner'
    photos={}
    posts=[]
    comments=[]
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
            if req['cmd']=='social20':
                a=req['args']
                if a['kind']=='write': posts.append(dict(id=1,author='demo',ts='2026-12-20T05:30:00Z',body=a['text'],photo=a['photo'],liked=False,saved=False,likes=0,replies=0))
                if a['kind']=='comment':comments.append(dict(id=2,author='demo',body=a['text']))
                return r.fulfill(headers=headers,json={'items':comments if a['kind']=='comments' else posts})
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
    go20('Лента')
    page.locator('.composer20').click()
    page.locator('textarea').fill('Новая запись')
    page.get_by_text('Опубликовать',exact=True).click()
    page.get_by_text('Новая запись',exact=True).wait_for()
    page.get_by_role('button',name='Нравится').click()
    page.locator('.tool20.filled').wait_for()
    page.get_by_role('button',name='Комментарии').click()
    page.get_by_placeholder('Ваш комментарий').fill('Отлично!')
    page.locator('dialog').get_by_text('Отправить').click()
    page.get_by_text('Отлично!',exact=True).wait_for()
    page.locator('dialog').get_by_text('Закрыть').click()
    page.wait_for_function("() => !document.querySelector('#toast').textContent", timeout=6500)
    print('Social Beta passed')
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
