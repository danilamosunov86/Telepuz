from pathlib import Path
from playwright.sync_api import sync_playwright
from time import monotonic

url='https://telepuz.test/Telepuz/'
rows=[]
def post(item):
    rows.append(dict(item,id=len(rows)+1))

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
    def client(uid):
        p=browser.new_page(viewport={'width':375,'height':750},service_workers='block')
        p.set_default_timeout(10000)
        p.route('**/*',lambda r:r.abort())
        p.route(url,lambda r:r.fulfill(content_type='text/html',body=Path('index.html').read_text()))
        p.route(url+'vendor/supabase-2.49.4.js',lambda r:r.fulfill(content_type='application/javascript',body=Path('vendor/supabase-2.49.4.js').read_text()))
        p.expose_function('postCall',post)
        p.expose_function('getCalls',lambda:list(reversed(rows)))
        p.on('pageerror',lambda e: print('Page error',str(e)[:120]))
        p.on('dialog',lambda d:(print('Dialog',d.message[:100]),d.dismiss()))
        p.goto(url)
        p.locator('#splash').wait_for(state='detached')
        p.evaluate("""uid=>{
          me={id:uid,username:uid};api.from=table=>{
            const q=new Proxy({},{get:(_,key)=>{
              if(key==='then')return (resolve)=>getCalls().then(r=>resolve({data:table==='call_signals'?r:[]}));
              if(key==='insert')return async item=>{await postCall({...item,created_at:new Date().toISOString()});return {data:[]}};
              if(key==='maybeSingle')return async()=>({data:{username:'friend'}});
              return ()=>q;
            }});return q;
          };
          api.rpc=async()=>({data:null});
          window.callState=()=>activeCall&&[activeCall.pc?.connectionState,activeCall.rx,activeCall.tx,activeCall.ready,activeCall.backup,activeCall.ctx?.state];
        }""",uid)
        return p
    a,b=client('alice'),client('bob')
    def start():
        a.evaluate("()=>dial({id:'bob',username:'bob'})")
        b.get_by_role('button',name='Принять').wait_for()
    def press(p,label):
        p.get_by_role('button',name=label,exact=True).click()
    start()
    press(b,'Отклонить')
    a.wait_for_function('!activeCall')
    print('Decline passed')
    start()
    press(b,'Принять')
    try:
        for p in (a,b):
            p.wait_for_function("activeCall?.pc?.connectionState==='connected' && !activeCall.backup")
            p.wait_for_function("""async()=>[...(await activeCall.pc.getStats()).values()].some(x=>x.type==='inbound-rtp'&&x.kind==='audio'&&x.bytesReceived>0)""")
            p.wait_for_function("activeCall.audio.currentTime>0 && !activeCall.audio.paused")
        print('Two-way WebRTC audio passed')
        press(a,'Выключить микрофон')
        assert a.evaluate("!activeCall.stream.getAudioTracks()[0].enabled")
        press(a,'Включить микрофон')
        a.evaluate("()=>relay(activeCall)")
        for p in (a,b):
            p.wait_for_function("activeCall?.rx>=4 && activeCall.next>0 && activeCall.ctx.state==='running'")
        print('Two-way encrypted Realtime audio passed')
        for p in (a,b):
            p.evaluate('window.tracks=activeCall.stream.getTracks()')
        press(a,'Завершить звонок')
        for p in (a,b):
            p.wait_for_function("!activeCall&&tracks.every(t=>t.readyState==='ended')")
        print('Hangup and microphone release passed')
    finally:
        for p in (a,b):print('Final media state',p.evaluate('callState()'))
    # Suppress all direct routes in the synthetic signalling transport.
    for p in (a,b):
        p.evaluate("""()=>{
          const orig=localSDP;
          localSDP=async(c,desc)=>{
             const d=await orig(c,desc);
             d.sdp=d.sdp.split(String.fromCharCode(10)).filter(line=>!line.startsWith('a=candidate:')).join(String.fromCharCode(10));
             return d;
          };
        }""")
    start()
    press(b,'Принять')
    for p in (a,b):
        p.wait_for_function("activeCall?.backup && activeCall.rx>=4 && activeCall.pc.connectionState!=='connected'",timeout=20000)
    print('Two-way automatic failover without direct ICE routes passed')
    press(b,'Завершить звонок')
    a.wait_for_function('!activeCall')
    browser.close()
