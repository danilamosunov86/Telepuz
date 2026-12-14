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
    page.locator('#boot-recovery button').wait_for()
    page.route(url+'vendor/supabase-2.49.4.js',lambda r:r.fulfill(content_type='application/javascript',body=sdk))
    page.locator('#boot-recovery button').click()
    page.get_by_text('Вход в Telepuz',exact=True).wait_for()
    page.close()
    print('Failed SDK and user retry passed')

    pending='new Promise(()=>{})'
    page=open_page('window.supabase={createClient:()=>({auth:{onAuthStateChange(){},getSession:()=>'+pending+'}})}')
    page.locator('#boot-recovery button').wait_for(timeout=12500)
    assert not page.locator('#splash').count()
    page.close()
    print('Stalled session timeout passed')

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

    page=open_page(None,stall=True)
    page.locator('#boot-recovery button').wait_for(timeout=12500)
    assert not page.locator('#splash').count()
    page.close()
    browser.close()
    print('Stalled script timeout passed')
