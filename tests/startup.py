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
    browser.close()
    print('Stalled script timeout passed')
