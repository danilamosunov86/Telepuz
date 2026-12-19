from playwright.sync_api import sync_playwright
import json,http.server,threading,functools
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory='.'));threading.Thread(target=s.serve_forever,daemon=True).start()
state=json.loads('{"bio":false,"day":"2026-12-19","log":null,"otp":false,"pin":false,"vip":false,"best":null,"boss":false,"lots":null,"room":1,"snow":200,"duels":null,"gifts":null,"muted":null,"santa":null,"stars":3000,"stats":null,"tasks":[0,0,0],"until":null,"awards":null,"offers":null,"pinned":null,"queued":null,"rights":[],"catalog":[{"id":1,"cap":2027,"emoji":"🦉","price":50,"title":"Полярная сова","issued":0},{"id":2,"cap":500,"emoji":"🔮","price":100,"title":"Снежный шар","issued":0},{"id":3,"cap":100,"emoji":"🐉","price":200,"title":"Ледяной дракон","issued":0},{"id":4,"cap":270,"emoji":"🎄","price":80,"title":"Новогодняя ель","issued":0}],"holiday":true,"records":null,"reports":null,"blockedIds":null}');state.update(id='qa',people=[dict(id='qa',name='Test',nick='test',active=True,theme='night',num=1,tree='',xp=0)],notes=[],devices=[],visits=[],rooms=[dict(id=1,title='Общая беседа',kind='group')],messages=[])
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},service_workers='block');p.set_default_timeout(7000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 def mock(r):
  if '127.0.0.1' in r.request.url:r.continue_()
  elif 'telepuz-winter19' in r.request.url:r.fulfill(json=state,headers={'Access-Control-Allow-Origin':'*'})
  else:r.abort()
 p.add_init_script("localStorage.setItem('telepuz-film-0.19.0','1')");p.route('**/*',mock);p.goto('http://127.0.0.1:%d/'%s.server_port);p.wait_for_timeout(450)
 try:
  print(p.evaluate('typeof openWinter19'),errors)
  p.evaluate("""async()=>{document.querySelector('#splash')?.remove(); me={id:'qa',name:'Test',username:'test'};api.auth.getSession=async()=>({data:{session:{access_token:'qa',user:{id:'qa'}}}});tab=5;await render()}""")
  p.get_by_text('❄ Зимний сезон',exact=True).click()
  frame=p.frame_locator('#tp-season19 iframe');frame.locator('nav').wait_for()
  for n in ['Игры','Зима','Профиль','Магазин','Чаты','Защита','Premium','Обзор']:
   frame.locator('nav').get_by_text(n,exact=True).click();p.wait_for_timeout(100);print(n,frame.locator('main').inner_text()[:44],frame.locator('body').evaluate('el=>el.scrollWidth'),frame.locator('#toast').inner_text())
  p.locator('#tp-season19 button').first.click()
  p.evaluate('async()=>{tab=4;await render()}');op=p.get_by_text('❄ Открыть зимний сезон');op.evaluate('e=>e.scrollIntoView({block:"center"})');op.click();frame.locator('nav').wait_for()
  assert not errors,errors;print('Info passed')
 finally:
  print(errors); print([f.locator('body').inner_text()[:105] for f in p.frames]);b.close()
