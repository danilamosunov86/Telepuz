# Runs only after the actual beta APK has been copied out of the build directory.
import re, subprocess as sp, time, xml.etree.ElementTree as ET
from pathlib import Path
import sys
def adb(*args):
    return sp.check_output(['adb',*args],timeout=25).decode(errors='replace')
def screen():
    adb('shell','uiautomator','dump','/sdcard/check.xml')
    xml=adb('exec-out','cat','/sdcard/check.xml')
    return ET.fromstring(xml)
def tap(node):
    x,y,a,b=map(int,re.findall(r'\d+',node.attrib['bounds']))
    adb('shell','input','tap',str((x+a)//2),str((y+b)//2))
def wait(label,click=False):
    for _ in range(18):
        time.sleep(2)
        try:
            root=screen()
        except (ET.ParseError,sp.SubprocessError): continue
        if any("Pixel Launcher isn't responding" in n.get('text','') for n in root.iter()):
            for n in root.iter():
                if n.get('text','').lower()=='wait':tap(n);break
            continue
        for n in root.iter():
            if label in n.get('text',''):
                if click:tap(n)
                return
    raise RuntimeError('Missing '+label)
if sys.argv[1]=='prepare':
    html=Path('beta-assets/index.html')
    html.write_text(html.read_text()+"""<script>
    setTimeout(()=>{
      const uid='11111111-2222-4333-a444-555555555555';
      const e={uid,kind:'message',actor:'22222222-3333-4444-aaaa-555555555555',item:'17',at_ms:Date.now()};
      me={id:uid,banned:true};betaReady=uid;
      openNotice=async event=>{
        if(event.uid===uid&&event.actor===e.actor&&event.item==='17')
          document.body.innerHTML='<h1>Notification route verified</h1>';
      };
      betaWire={cfg:{uid,token:'a'.repeat(64),kinds:'message',since:0},batch:{uid,now_ms:Date.now(),events:[e]}};
      document.body.innerHTML='<h1>Test alert ready</h1>';
    },7000);
    </script>""")
else:
    wait('Test alert ready')
    time.sleep(3)
    adb('shell','cmd','statusbar','expand-notifications')
    wait('Новое сообщение',True)
    wait('Notification route verified')
    print('Android notification and tap delivery passed')
