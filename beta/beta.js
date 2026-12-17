'use strict';
const app=document.querySelector('#app'),toast=document.querySelector('#toast');
const authBase='https://wtphdkargxwapqhiktxt.supabase.co',publicKey='sb_publishable_1fnr1WIn5_ttDYuPDq0Iiw_Kfi-IGz1';
const authClient=(key)=>supabase.createClient(authBase,publicKey,{auth:{storageKey:key,detectSessionInUrl:false,autoRefreshToken:false}});
const beta=authClient('tp-beta18-session');let mainClient;
let client=beta,state=null,tab='home',room=1,tokenTimer,clean=()=>{},generation=0,stopped=false,pending=false,refreshing=false;
const arr=x=>x||[],date=x=>new Date(x).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const node=(tag,cls,...kids)=>{const a=document.createElement(tag);if(cls)a.className=cls;a.append(...kids.filter(k=>k!==false&&k!=null));return a};
const div=(...a)=>node('div','stack',...a),row=(...a)=>node('div','row',...a),between=(...a)=>node('div','row between',...a),title=t=>node('h1','',t),h=t=>node('h2','',t),b=t=>node('strong','',t),sm=t=>node('small','',t),p=t=>node('p','',t),card=(...a)=>node('section','',...a),tag=t=>node('span','tag',t),item=(...a)=>node('div','item',...a);
function say(t){clearTimeout(tokenTimer);toast.textContent=t;tokenTimer=setTimeout(()=>toast.textContent='',4500)}
function btn(t,fn,cls=''){let el=node('button',cls,t);el.type='button';el.onclick=async()=>{if(el.disabled)return;el.disabled=true;try{await fn()}catch(e){say(e.message||'Ошибка')}finally{el.disabled=false}};return el}
const primary=(t,fn)=>btn(t,fn,'pri'),mini=(t,fn)=>btn(t,fn,'mini');
function input(t,type='text'){const e=node('input');e.type=type;e.placeholder=t;e.setAttribute('aria-label',t);return e}
function choose(label,list){const e=node('select');e.setAttribute('aria-label',label);for(const [v,t] of list)e.add(new Option(t,v));return e}
function checkbox(t,checked){const e=input(t,'checkbox');e.checked=!!checked;return node('label','',e,t)}
const icons={home:'M3 10L12 3l9 7v11h-7v-7h-4v7H3z',premium:'M3 6l5 5 4-7 4 7 5-5-2 12H5zM6 21h12',race:'M3 18l6-12 4 7 3-5 5 10zM3 21h18',shop:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C-1 8 8-3 12 9C25 8 16-3 12 9',chat:'M20 15a9 9 0 1 0-15 3l-2 4 6-2a9 9 0 0 0 11-5M8 11h8M8 14h5',admin:'M12 2l9 4v5q-1 7-9 11Q4 18 3 11V6zM8 11l3 3 5-6',safe:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',event:'M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3'};
function icon(key){const v=document.createElementNS('http://www.w3.org/2000/svg','svg');v.setAttribute('width',23);v.setAttribute('height',23);v.setAttribute('viewBox','0 0 24 24');v.innerHTML='<path d="'+icons[key]+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';return v}
const pages={home:['Обзор','Новости и уведомления',home],chat:['Чаты','Беседы и каналы',chats],race:['Игры','Снежная гонка и турнир',games],shop:['Магазин','Коллекция и обмен',shop],event:['Зима','Календарь и задания',winter],premium:['Premium','Темы, значки и подарки',premium],safe:['Защита','Устройства и вход',security],admin:['Команда','Жалобы и управление',admin]};
function logo(){const img=node('img');img.src='../IMG_0755.png';img.alt='';return node('div','brand',img,'Telepuz',tag('BETA · 0.18.0'))}
function leave(){generation++;document.querySelector('#popPhoto')?.close();clean();clean=()=>{};document.querySelector('#pop')?.remove();app.replaceChildren()}
function entrance(message=''){
 leave();photos.clear();state=null;pane=selected=query='';filter='all';tab='home';document.body.className='';const mail=input('Электронная почта','email'),pw=input('Пароль','password');mail.autocomplete='email';pw.autocomplete='current-password';
 const back=node('a','','Основной Telepuz ↗');back.href='../';
 const login=primary('Войти в Beta',async()=>{
 if(!pw.value||!mail.checkValidity()||!mail.value.trim())return say('Укажите почту и пароль Telepuz');
 const {error}=await beta.auth.signInWithPassword({email:mail.value.trim(),password:pw.value});pw.value='';
 if(error)return say('Проверьте почту и пароль или подключение');
 client=beta;await openBeta()
 });
 pw.onkeydown=e=>{if(e.key==='Enter')login.click()};
 let box=card(logo(),title('Зимний сезон'),p(message||'Закрытое тестирование для приглашённых участников.'),sm('Войдите с аккаунтом Telepuz. Покупки и награды действуют только здесь.'),mail,pw,login,btn('Продолжить с сеансом Telepuz',async()=>{mainClient??=authClient('sb-wtphdkargxwapqhiktxt-auth-token');if(!(await mainClient.auth.getSession()).data.session)return say('Нет активного сеанса. Введите почту и пароль.');client=mainClient;await openBeta()}),back);
 app.append(node('div','login',box))
}
async function rpc(cmd,args={}){
 const {data:{session}}=await client.auth.getSession();if(!session){entrance();throw Error('Войдите в Beta')}
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),18000);let r;
 try{r=await fetch(authBase+'/functions/v1/telepuz-beta18',{method:'POST',headers:{apikey:publicKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({cmd,args}),signal:ctl.signal})}catch{throw Error('Нет ответа сервера. Обновите данные перед повтором.')}finally{clearTimeout(timer)}
 if(r.status===401){entrance('Сеанс истёк. Войдите снова.');throw Error('Нужен вход')}
 if(!r.ok)throw Error('Сервис Beta временно недоступен');
 const d=await r.json();
 if(d.denied||d.revoked){entrance(d.denied?'Доступ закрыт. Попросите создателя добавить ваш ник в Beta.':'Сеанс Beta отозван. Войдите заново.');throw Error('Доступ закрыт')}
 if(d.locked){lockPage(d);throw Error('Beta заблокирована')}
 if(d.error)throw Error(d.error);
 return d
}
async function refresh(render=true){
 const gen=generation;try{
 const next=await rpc('state',{room});if(gen!==generation)return;
 const old=state;state=next;room=state.room;if(old&&String(old.rights)!==String(next.rights))render=true;
 const live=new Set(state.people.map(x=>x.photoRev));
 for(const k of photos.keys())if(!live.has(k))photos.delete(k);
 if(!render)document.querySelectorAll('[data-person]').forEach(syncPhoto);
 if(render)draw();
 else if(!document.querySelector('#popPhoto')&&old&&state.notes?.[0]?.id!==old.notes?.[0]?.id&&state.notes?.[0]){say(state.notes[0].body);if(tab==='home')draw()}
 }catch(e){if(!app.childElementCount||!state&&!app.querySelector('.login'))entrance('Проверьте подключение и повторите вход.');say(e.message)}
}
async function act(cmd,args={},notice='Готово'){
 if(pending)return;pending=true;
 try{const r=await rpc(cmd,{...args,nonce:crypto.randomUUID()});if(r.room)room=r.room;await refresh();say(r.notice||notice)}
 finally{pending=false}
}
function move(name){tab=name;draw();scrollTo(0,0)}
const who=id=>state.people.find(x=>x.id===id)||{name:'Бывший участник',nick:'—'},nickname=id=>'@'+who(id).nick;
const members=(self=true)=>state.people.filter(x=>x.active&&(self||x.id!==state.id)).sort((x,y)=>Number(y.id===state.id)-Number(x.id===state.id)).map(x=>[x.id,'@'+x.nick+(x.id===state.id?' · вы':'')]);
const photos=new Map(),fetching=new Set();
let photoTimer;
function portrait(id){
 const x=who(id),el=node('span','avatar '+(x.frame||'')+(x.motion?' moving':''),(x.name||'?').slice(0,1));
 el.dataset.person=id;
 syncPhoto(el);
 return el
}
function syncPhoto(el){
 const x=who(el.dataset.person),key=x.photoRev;
 if(el.dataset.rev!==(key||'')){
  el.dataset.rev=key||'';el.textContent=(x.name||'?').slice(0,1)
 }
 if(!key||el.querySelector('img'))return;
 if(photos.has(key)){
  const img=node('img');img.alt='';img.src='data:image/jpeg;base64,'+photos.get(key);
  img.onerror=()=>el.textContent=(x.name||'?').slice(0,1);
  el.replaceChildren(img)
 }else if(!fetching.has(key)){
  clearTimeout(photoTimer);photoTimer=setTimeout(loadPhotos,25)
 }
}
async function loadPhotos(){
 if(!state)return;
 const keys=[...new Set(Array.from(document.querySelectorAll('[data-rev]'),x=>x.dataset.rev))].filter(k=>k&&!photos.has(k)&&!fetching.has(k));
 for(let i=0;i<keys.length;i+=24){
  const batch=keys.slice(i,i+24),uid=state?.id;if(!uid)return;
  batch.forEach(k=>fetching.add(k));
  try{
   const data=await rpc('photos',{keys:batch});
   if(state?.id!==uid)return;
   for(const [key,value] of Object.entries(data.photos))photos.set(key,value);
   document.querySelectorAll('[data-rev]').forEach(syncPhoto)
  }catch{return}finally{batch.forEach(k=>fetching.delete(k))}
 }
}
function face(id){const x=who(id);return row(portrait(id),div(b(x.name+' '+(x.badge||'')),sm('@'+x.nick)))}
function editPhoto(){
 const dialog=node('dialog','photoDialog'),file=input('Фотография','file'),zoom=input('Масштаб','range'),canvas=node('canvas');
 dialog.id='popPhoto';dialog.setAttribute('aria-label','Фото профиля');
 file.accept='image/*';file.hidden=true;zoom.min=1;zoom.max=4;zoom.step=.01;zoom.value=1;
 canvas.width=canvas.height=320;canvas.setAttribute('aria-label','Предпросмотр фото');
 const ctx=canvas.getContext('2d',{alpha:false}),hint=sm('Фото увидят только участники Beta.'),preview=node('div','photoView',portrait(state.id)),controls=div(canvas,sm('Перетащите фото и настройте масштаб'),zoom);
 let img=null,dx=0,dy=0,drag=null,version=0;
 function paint(){
  if(!img)return;
  const scale=320/Math.min(img.naturalWidth,img.naturalHeight)*Number(zoom.value),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  dx=Math.max((320-w)/2,Math.min((w-320)/2,dx));dy=Math.max((320-h)/2,Math.min((h-320)/2,dy));
  ctx.fillStyle='#27234e';ctx.fillRect(0,0,320,320);ctx.drawImage(img,(320-w)/2+dx,(320-h)/2+dy,w,h)
 }
 zoom.oninput=paint;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,dx,dy]};
 canvas.onpointermove=e=>{if(!drag)return;const ratio=320/canvas.clientWidth;dx=drag[2]+(e.clientX-drag[0])*ratio;dy=drag[3]+(e.clientY-drag[1])*ratio;paint()};
 canvas.onlostpointercapture=()=>drag=null;
 const pick=btn('Выбрать фото',()=>file.click()),cancel=mini('Отмена',()=>dialog.close());
 async function send(kind){
  if(pending)return;
  let text='';
  if(kind==='set'){
   if(!img)return;
   for(const quality of [.9,.78,.64,.5,.36,.25]){
    text=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(text.length<=65536)break
   }
   if(text.length>65536){hint.textContent='Не удалось сжать фото. Выберите другое.';return}
  }
  pending=true;pick.disabled=cancel.disabled=remove.disabled=save.disabled=true;
  hint.textContent='Сохранение…';
  try{
   await rpc('avatar',{kind,text});dialog.close();await refresh();say(kind==='set'?'Аватарка обновлена':'Аватарка удалена')
  }catch(e){hint.textContent=e.message}
  finally{pending=false;pick.disabled=cancel.disabled=remove.disabled=save.disabled=false}
 }
 const save=primary('Сохранить фото',()=>send('set')),remove=btn('Удалить фото',()=>confirm('Удалить аватарку в Beta?')&&send('remove'),'danger');
 dialog.oncancel=e=>{if(pending)e.preventDefault()};
 controls.hidden=save.hidden=true;
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f)return;
  const v=++version;save.disabled=false;
  if(f.size>20*1024*1024||!f.type.startsWith('image/')||f.type.includes('svg')){hint.textContent='Выберите фотографию до 20 МБ.';return}
  const url=URL.createObjectURL(f),pic=new Image();pic.src=url;save.disabled=true;hint.textContent='Загружаем фото…';
  try{
   await pic.decode();if(v!==version||!dialog.open)return;
   if(!pic.naturalWidth||!pic.naturalHeight)throw Error();
   img=pic;dx=dy=0;zoom.value=1;preview.hidden=remove.hidden=true;controls.hidden=save.hidden=false;
   paint();hint.textContent='В Beta сохранится только выбранный кадр.'
  }catch{if(v===version)hint.textContent='Не удалось открыть фото. Попробуйте JPEG или PNG.'}
  finally{URL.revokeObjectURL(url);if(v===version)save.disabled=false}
 };
 dialog.onclose=()=>{img=null;dialog.remove()};
 dialog.append(div(between(h('Фото профиля'),cancel),preview,controls,file,pick,save,who(state.id).photoRev&&remove,hint));
 document.body.append(dialog);dialog.showModal()
}
function draw(){
 leave();const my=who(state.id);
 pages.admin[0]=staff()?'Админ-панель':'Обращения';
 pages.admin[1]=staff()?'Управление Beta':'Подать жалобу';document.body.className=state.vip?my.theme:'night';
 const nav=node('nav');for(const [key,[name]] of Object.entries(pages)){const z=btn(name,()=>move(key),key===tab?'on':'');z.prepend(icon(key));nav.append(z);if(key===tab)requestAnimationFrame(()=>nav.scrollLeft=Math.max(0,z.offsetLeft-nav.clientWidth/2))}
 let main=node('main');app.append(node('header','',logo(),row(staff()&&btn('Админ-панель',()=>move('admin'),'adminLink'),mini(state.snow+' ❄',()=>move('shop')),mini(state.stars+' ☆',()=>move('premium')))),nav,main);
 main.append(pages[tab][2](),sm('Beta 0.18.0 · Отдельные данные и тестовая валюта. Реальных списаний нет.'));
}
function home(){
 const list=node('div','grid');
 for(const [key,[name,desc]] of Object.entries(pages).slice(1)){const link=btn(icon(key),()=>move(key),'cardbtn');link.append(node('span','',name,sm(desc)),b('›'));list.append(link)}
 const notes=card(between(h('События'),mini('Обновить',()=>refresh())));
 for(const n of arr(state.notes).slice(0,6))notes.append(item(n.body,sm(date(n.ts))));
 return div(node('section','hero',tag('СЕЗОН 01   /   BETA'),title('Снежная гонка'),p('Лови звёзды на спуске. Набери 90 очков за заезд и получи награду недели.'),primary('На старт →',()=>move('race'))),between(btn(face(state.id),editPhoto,'photoButton'),mini('Изменить фото',editPhoto),tag(state.boss?'СОЗДАТЕЛЬ':state.vip?'PREMIUM':'ТЕСТЕР')),list,notes)
}
function premium(){
 const my=who(state.id),to=choose('Для кого',members()),themes=choose('Тема',[['night','Полярная ночь'],['ice','Северное сияние'],['berry','Ягодный закат']]),badge=choose('Значок',['✦','👑','💎','🌙'].map(v=>[v,v])),motion=checkbox('Анимация аватара',my.motion);
 themes.value=my.theme;badge.value=my.badge||'✦';
 return div(title('Premium'),card(h(state.vip?'Активен до '+date(state.until):'30 дней Premium'),p('Три темы, анимированный аватар и значок рядом с именем. Можно подарить другу.'),sm('Тестовый счёт · '+state.stars+' звёзд. Без платежа в Telegram.'),to,primary('Активировать · 150 тестовых ☆',()=>confirm('Premium для '+nickname(to.value)+' на 30 дней за 150 тестовых ☆?')&&act('premium',{target:to.value}))),state.vip&&card(h('Ваш стиль'),themes,badge,motion,btn('Сохранить',()=>act('look',{kind:themes.value,text:badge.value,motion:motion.firstChild.checked,frame:my.frame}))))
}
function winter(){
 const d=new Date(state.day+'T00:00:00Z'),day=d.getUTCDate(),month=d.getUTCMonth(),days=new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate();
 const calendar=node('div','row cal');for(let i=1;i<=days;i++){const str=state.day.slice(0,8)+String(i).padStart(2,'0');calendar.append(node('span','day '+(i===day?'today':''),arr(state.awards).includes('advent'+str)?'✓':i))}
 const tasks=card(h('Задания дня'),sm('Новый день начинается в полночь по Москве.'));
 ['race','chat'].forEach((kind,i)=>{const done=arr(state.awards).includes(kind+state.day),z=btn(done?'Получено':'Забрать 25 ❄',()=>act('task',{kind}));z.disabled=done||!state.tasks[i];tasks.append(between(i?'Написать в чат':'Завершить заезд',z))});
 const clock=h('');function tick(){const now=Date.now(),year=new Date(now+10800000).getUTCFullYear()+1,n=Math.max(0,Math.floor((Date.UTC(year,0,1)-10800000-now)/1000));clock.textContent=Math.floor(n/86400)+' дн. '+[n/3600,n/60,n].map((x,i)=>String(Math.floor(x)%(i?60:24)).padStart(2,'0')).join(':')}
 tick();let timer=setInterval(tick,1000);clean=()=>clearInterval(timer);
 const my=who(state.id),frame=choose('Рамка',[['none','Без рамки'],['frost','Иней'],['gold','Золото']]);frame.value=my.frame;
 return div(node('section','hero',tag('ДО НОВОГО ГОДА · МСК'),clock,p('Праздничный сезон до 14 января 2027 года')),card(h(d.toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})),calendar,state.holiday?(arr(state.awards).includes('advent'+state.day)?b('Сегодня награда получена'):primary('Открыть день · '+(15+5*(day%5))+' ❄',()=>act('calendar'))):sm('Календарь закрыт')),tasks,card(h('Рамка профиля'),face(state.id),frame,btn('Применить',()=>act('look',{kind:state.vip?my.theme:'night',text:my.badge||'✦',motion:!!my.motion,frame:frame.value}))))
}
function shop(){
 const to=choose('Получатель',members()),grid=node('div','grid');
 for(const g of state.catalog){
 const price=state.holiday?g.price*.8:g.price;
 const z=primary('Купить · '+price+' ❄',()=>confirm(g.title+' для '+nickname(to.value)+' за '+price+' ❄?')&&act('buy',{target:to.value,sku:g.id}));
 z.disabled=g.issued>=g.cap||state.snow<price||(!state.holiday&&g.id===4);
 grid.append(node('section','gift',node('span','big',g.emoji),h(g.title),sm('Осталось '+(g.cap-g.issued)+' из '+g.cap),z))
 }
 const code=input('Промокод'),mine=arr(state.gifts).filter(x=>x.owner===state.id);
 const text=id=>{let g=arr(state.gifts).find(y=>y.id===id);if(!g)return 'Недоступно';let c=state.catalog.find(x=>x.id===g.sku);return c.emoji+' '+c.title+' №'+g.serial};
 const box=card(h('Коллекция · '+mine.length),sm('Участники Beta видят коллекции для обмена.'));
 for(const g of mine)box.append(b(text(g.id)));
 if(mine.length&&members(false).length){
 const friend=choose('Участник',members(false)),give=choose('Ваш подарок',mine.map(x=>[x.id,text(x.id)])),target=div();
 friend.onchange=()=>{
 const theirs=arr(state.gifts).filter(x=>x.owner===friend.value),want=choose('Взамен',theirs.map(x=>[x.id,text(x.id)]));
 target.replaceChildren(btn('Подарить без обмена',()=>confirm('Передать '+text(+give.value)+' для '+nickname(friend.value)+'?')&&act('give',{target:friend.value,give:give.value})));
 if(theirs.length)target.append(sm('В обмен на'),want,primary('Предложить обмен',()=>act('swap',{target:friend.value,give:give.value,want:want.value})));else target.append(sm('У друга пока нет подарков для обмена.'))
 };friend.onchange();box.append(h('Передача и обмен'),friend,give,target)
 }
 for(const o of arr(state.offers)){
 const incoming=o.recipient===state.id;box.append(item(b(incoming?'От '+nickname(o.sender):'Для '+nickname(o.recipient)),text(o.give)+' ⇄ '+text(o.want),incoming&&btn('Принять обмен',()=>confirm('Отдать '+text(o.want)+' за '+text(o.give)+'?')&&act('accept',{offer:o.id})),mini('Отменить',()=>act('cancel',{offer:o.id}))))
 }
 return div(between(title('Магазин'),mini('Обновить',()=>refresh())),card(b('На счёте '+state.snow+' ❄'),state.holiday&&tag('ЗИМНЯЯ СКИДКА 20%'),sm('Кому купить подарок?'),to),grid,box,card(h('Промокод'),code,btn('Применить',()=>act('promo',{text:code.value}))))
}
function games(){
 const rank=card(h('Турнир недели'),sm('Лучший заезд каждого игрока с понедельника. 90+ очков дают 100 ❄ один раз в неделю.'));
 arr(state.best).forEach((q,i)=>rank.append(between((i+1)+' · '+nickname(q.uid),b(q.points+' очк.'))));
 const reward=btn(arr(state.awards).some(x=>x.startsWith('cup'))?'Награда получена':'Забрать 100 ❄',()=>act('tournament'));reward.disabled=!arr(state.best).some(x=>x.uid===state.id&&x.points>=90)||reward.textContent==='Награда получена';
 rank.append(reward);
 const log=card(h('Мои заезды'));for(const q of arr(state.records))log.append(between(date(q.started),b(q.score+' очк.')));
 return div(node('section','hero',tag('12 ВОРОТ · 12 СЕКУНД'),title('Снежная гонка'),p('Веди сани к звезде. Нажми на нужную дорожку или используй стрелки. Каждая звезда даёт 10 очков.'),primary('Начать заезд',race)),rank,log,btn('Ежедневные задания',()=>move('event')))
}
async function race(){
 const g=generation,r=await rpc('start');if(g!==generation)return;
 const canvas=node('canvas'),score=h('На старт!'),panel=node('section','race');canvas.width=640;canvas.height=720;const ctx=canvas.getContext('2d');
 const x=[124,320,516];let target=1,pos=320,t0=performance.now(),index=0,answer='',points=0,frame,hit=-1;
 function lane(n){target=Math.max(0,Math.min(2,n))}
 function key(e){if(e.key==='ArrowLeft')lane(target-1);if(e.key==='ArrowRight')lane(target+1)}
 document.addEventListener('keydown',key);canvas.onpointerdown=e=>lane(Math.floor(3*e.offsetX/canvas.clientWidth));
 panel.append(between(score,mini('Выйти',()=>move('race'))),canvas,row(...['Лево','Центр','Право'].map((l,i)=>btn(l,()=>lane(i)))));
 document.querySelector('main').replaceChildren(panel);panel.scrollIntoView({block:'center'});
 function stop(){cancelAnimationFrame(frame);document.removeEventListener('keydown',key)}clean=stop;
 const bg=ctx.createLinearGradient(0,0,0,720);bg.addColorStop(0,'#27265f');bg.addColorStop(.4,'#6152bf');bg.addColorStop(1,'#93d6ff');
 function drawFrame(stamp){
 const t=(stamp-t0)/1000;pos+=(x[target]-pos)*.35;ctx.fillStyle=bg;ctx.fillRect(0,0,640,720);
 function poly(pts,c){ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);ctx.closePath();ctx.fillStyle=c;ctx.fill()}
 for(const k of [-80,130,320,510]){poly([[k,216],[k+125,60],[k+270,216]],'#686fac');poly([[k+75,123],[k+125,60],[k+187,127],[k+119,99]],'#dbebff')}
 for(let j=0;j<3;j++){const c=x[j];poly([[320+(c-415)*.23,200],[320+(c-225)*.23,200],[320+(c-225)*1.2,720],[320+(c-415)*1.2,720]],j===target?'#bceaff':'#94adf2')}
 for(let j=0;j<55;j++){ctx.fillStyle='#ffffffb0';ctx.fillRect((j*157)%640,(j*77+t*185)%720,3+j%3,3+j%3)}
 for(let j=0;j<12;j++){const f=t-j;if(f<-.35||f>1.24||j===hit)continue;const y=205+400*Math.max(f,0)**1.55,c=320+(x[r.track[j]]-320)*(.23+.77*Math.max(f,0)**1.55),size=16+26*Math.max(f,0);poly(Array.from({length:10},(_,i)=>[c+Math.sin(i*.628)*size*(i%2?.5:1),y-Math.cos(i*.628)*size*(i%2?.5:1)]),'#ffcf32')}
 ctx.fillStyle='#15134b';ctx.fillRect(pos-39,587,78,87);ctx.fillStyle='#fb446b';ctx.fillRect(pos-46,597,92,60);ctx.fillStyle='white';ctx.font='bold 34px system-ui';ctx.textAlign='center';ctx.fillText('T',pos,639);
 while(index<12&&t>=index+1){answer+=target;if(target===r.track[index]){points+=10;hit=index}index++}
 score.textContent=points+' очков · '+Math.max(0,12-Math.floor(t))+' с';
 if(index<12)frame=requestAnimationFrame(drawFrame);else{stop();rpc('finish',{id:r.id,text:answer}).then(async v=>{if(g===generation){await refresh();say('Финиш · '+v.score+' очков')}}).catch(e=>{if(g===generation)move('race');say(e.message)})}
 }frame=requestAnimationFrame(drawFrame)
}
let pane='',selected='',query='',filter='all';
const staff=()=>state.boss||state.rights.some(x=>['moderate','audit','codes'].includes(x));
const rightsLabels={moderate:'Модерация',audit:'Журнал и статистика',codes:'Промокоды'};
function admin(){
 const can=x=>state.boss||state.rights.includes(x),queue=arr(state.reports);
 const active=state.people.filter(x=>x.active),muted=x=>new Date(x.muteUntil)>new Date();
 const out=div(),others=members(false);
 function complaint(){
  if(!others.length)return card(h('Подать жалобу'),sm('В Beta пока нет других участников.'));
  const target=choose('Участник',others),reason=input('Опишите ситуацию');reason.maxLength=300;
  return card(h('Подать жалобу'),target,reason,primary('Отправить жалобу',()=>reason.value.trim().length<3?say('Добавьте описание'):act('report',{target:target.value,text:reason.value},'Жалоба отправлена')))
 }
 if(!staff())return div(title('Обращения'),complaint());
 const tabs={},bar=node('div','paneltabs'),open=key=>{pane=key;move('admin')};
 function jump(id){selected=id;filter='all';query='';open('Участники')}
 if(state.boss||can('moderate'))tabs['Участники']=directory;
 if(can('moderate'))tabs['Жалобы']=reports;
 if(can('codes'))tabs['Промокоды']=codes;
 if(can('audit'))tabs['Журнал']=audit;
 if(!Object.hasOwn(tabs,pane))pane=Object.keys(tabs)[0];
 const head=node('section','control',between(tag(state.boss?'СОЗДАТЕЛЬ':'КОМАНДА'),mini('Обновить',()=>refresh())),title('Админ-панель'),sm('Только Telepuz Beta · 0.18.0'));
 const metrics=row();
 function metric(n,label,key){const x=btn(node('strong','num',n),()=>open(key),'stat');x.append(sm(label));metrics.append(x)}
 if(tabs['Участники'])metric(active.length,'С доступом','Участники');
 if(can('moderate'))metric(queue.length,'Жалобы','Жалобы');
 if(can('audit'))metric(arr(state.stats).reduce((n,x)=>n+Number(x.total),0),'Действия','Журнал');
 if(metrics.children.length)head.append(metrics);
 for(const key of Object.keys(tabs)){const button=btn(key,()=>open(key),key===pane?'pri':'');button.setAttribute('aria-pressed',String(key===pane));bar.append(button)}
 out.append(head,bar,tabs[pane]());
 if(others.length)out.append(node('details','',node('summary','','Обратиться к команде'),complaint()));
 return out;
 function directory(){
  const view=div();
  if(state.boss){
   const nick=input('@ник Telepuz');
   view.append(card(h('Доступ к Beta'),row(nick,primary('Добавить тестировщика',()=>{
    const text=nick.value.trim();if(!text.replace(/^@/,''))return say('Укажите ник');
    if(confirm('Открыть доступ к Beta для '+text+'?')){filter='all';query='';return act('access',{kind:'add',text},'Доступ открыт')}
   }))))
  }
  const search=input('Поиск по имени или нику','search'),modes=[['all','Все участники'],['muted','Сейчас в муте'],['warn','С предупреждениями']];
  if(state.boss)modes.push(['team','Администрация'],['off','Без доступа']);
  const mode=choose('Фильтр участников',modes);search.value=query;mode.value=filter;if(!mode.value)mode.value='all';
  const list=node('div','roster'),body=div(),count=sm('');
  function render(){
   query=search.value;filter=mode.value;
   const term=query.trim().replace(/^@/,'').toLowerCase();
   const matches=state.people.filter(x=>(x.nick+' '+x.name).toLowerCase().includes(term)&&({all:true,team:x.creator||arr(x.rights).length,muted:muted(x),warn:x.warnings>0,off:!x.active})[filter]);
   count.textContent='Найдено · '+matches.length;
   list.replaceChildren();body.replaceChildren();
   if(!matches.length){body.append(sm('Участники не найдены'));return}
   const x=matches.find(x=>x.id===selected)||(!state.boss&&matches.find(x=>x.id!==state.id&&!x.creator))||matches[0];selected=x.id;
   for(const person of matches){
    const button=btn('@'+person.nick,()=>{selected=person.id;render()},person===x?'pri':'');
    if(!person.active)button.append(' · отключён');list.append(button)
   }
   const role=x.creator?'Создатель':!x.active?'Без доступа':arr(x.rights).length?'Команда':'Участник';
   body.append(between(face(x.id),tag(role)),sm('Предупреждения · '+(x.warnings||0)+(muted(x)?'   /   Мут до '+date(x.muteUntil):'')));
   if(!x.active){if(state.boss)body.append(btn('Вернуть доступ',()=>confirm('Вернуть доступ @'+x.nick+'?')&&act('access',{kind:'add',text:x.nick})));return}
   if(can('moderate')&&!x.creator&&x.id!==state.id){
    const reason=input('Причина действия');reason.maxLength=200;
    const action=(caption,cmd,kind)=>btn(caption,()=>{
     if(reason.value.trim().length<2)return say('Укажите причину');
     if(confirm(caption+' · @'+x.nick+'?'))return act(cmd,{target:x.id,text:reason.value,kind})
    });
    body.append(h('Модерация'),reason,row(action('Предупреждение','warn',''),muted(x)?action('Снять мут','mute','off'):action('Мут на час','mute','on')))
   }
   if(state.boss&&!x.creator&&x.id!==state.id){
    const toggles=Object.entries(rightsLabels).map(([k,v])=>[k,checkbox(v,arr(x.rights).includes(k))]);
    body.append(h('Полномочия'),...toggles.map(x=>x[1]),btn('Сохранить права',()=>confirm('Изменить права @'+x.nick+' в Beta?')&&act('rights',{target:x.id,rights:toggles.filter(a=>a[1].firstChild.checked).map(a=>a[0])})))
   }
   if(state.boss&&x.wallet){
    const currency=choose('Валюта',[['snow','Снежинки ❄'],['stars','Звёзды ☆']]),amt=input('Сумма от 1 до 10 000','number'),why=input('Основание начисления');why.maxLength=150;
    body.append(h('Тестовый баланс'),row(tag(x.wallet.snow+' ❄'),tag(x.wallet.stars+' ☆')),currency,amt,why,primary('Начислить',()=>{
     const amount=Number(amt.value);
     if(!Number.isInteger(amount)||amount<1||amount>10000||why.value.trim().length<2)return say('Укажите целую сумму от 1 до 10 000 и основание');
     if(confirm('Начислить @'+x.nick+' '+amount+(currency.value==='snow'?' ❄':' ☆')+' только в Beta?'))return act('credit',{target:x.id,amount,kind:currency.value,text:why.value},'Начислено в Beta')
    }))
   }
   if(state.boss&&!x.creator&&x.id!==state.id)body.append(btn('Отозвать доступ',()=>confirm('Закрыть Beta для @'+x.nick+' и снять права?')&&act('access',{text:x.nick,kind:'remove'}),'danger'))
  }
  search.oninput=mode.onchange=render;render();
  view.append(card(h('Участники'),search,mode,count,list,body));return view
 }
 function reports(){
  const box=card(h('Открытые жалобы'));
  if(!queue.length)box.append(sm('Открытых жалоб нет'));
  for(const r of queue)box.append(item(b(nickname(r.actor)+' → '+nickname(r.target)),sm(date(r.ts)),p(r.reason),row(state.people.some(x=>x.id===r.target)&&mini('К участнику',()=>jump(r.target)),mini('Закрыть жалобу',()=>confirm('Закрыть жалобу №'+r.id+'?')&&act('resolve',{report:r.id})))));
  return box
 }
 function codes(){
  const code=input('Код'),amount=input('Сумма ❄','number'),days=input('Дней','number');
  return card(h('Новый промокод'),sm('4–24 символа · латиница, цифры, дефис или подчёркивание'),code,sm('Снежинки · от 1 до 1000'),amount,sm('Срок действия · от 1 до 30 дней'),days,primary('Создать',()=>act('code',{text:code.value.trim(),amount:amount.value,days:days.value},'Промокод создан')))
 }
 function audit(){
  const log=card(h('Активность команды'));
  for(const r of arr(state.stats))log.append(between(nickname(r.actor),b(r.total+' действий')));
  const labels={access:'Доступ',code:'Промокод',rights:'Права',mute:'Мут',warn:'Предупреждение',resolve:'Жалоба',credit:'Начисление'};
  const type=choose('Тип действия',[['','Все действия'],...Object.entries(labels)]),entries=div();
  type.onchange=()=>{
   entries.replaceChildren();
   for(const e of arr(state.log).filter(e=>!type.value||e.action===type.value)){
    const detail=e.detail.trim().replace(/^(add|remove|on|off)\b/,k=>({add:'Открыт',remove:'Отозван',on:'На час',off:'Снят'})[k]);
    entries.append(item(b((labels[e.action]||e.action)+' · '+nickname(e.actor)),(e.target?nickname(e.target)+' ':'')+detail,sm(date(e.ts))))
   }
   if(!entries.children.length)entries.append(sm('Записей пока нет'))
  };type.onchange();log.append(h('Журнал'),sm('Последние 40 действий'),type,entries);return log
 }
}
function chats(){
 const r=state.rooms.find(v=>v.id===room),rooms=choose('Чат',state.rooms.map(x=>[x.id,(x.kind==='channel'?'◉ ':'# ')+x.title]));rooms.value=room;rooms.onchange=()=>{room=+rooms.value;refresh()};
 const newroom=node('details','',node('summary','','Создать беседу или канал')),name=input('Название'),kind=choose('Формат',[['group','Группа'],['channel','Канал · пишет только автор']]),closed=checkbox('Только выбранные участники',false);
 const users=members(false).map(([v,n])=>[v,checkbox(n,false)]);
 newroom.append(div(name,kind,closed,...users.map(x=>x[1]),primary('Создать',()=>act('room',{text:name.value,kind:kind.value,privacy:closed.firstChild.checked?'closed':'open',members:users.filter(x=>x[1].firstChild.checked).map(x=>x[0])}))));
 const flow=node('div','messages'),pin=sm(''),box=card(between(rooms,mini('Обновить',()=>update())),newroom,pin,flow);
 const canPin=state.boss||state.rights.includes('moderate')||r.owner===state.id;
 let active=true,stream,rec,limit,clock,recording=false,signature='';
 function paint(){
 const sig=JSON.stringify([state.messages,state.pinned]);if(sig===signature)return;signature=sig;
 pin.textContent=state.pinned?'📌 '+state.pinned.slice(0,120):'';
 const bottom=flow.scrollHeight-flow.scrollTop-flow.clientHeight<50,old=flow.scrollTop;flow.replaceChildren();
 if(!state.messages)flow.append(sm('Начните беседу в Beta.'));
 for(const m of arr(state.messages)){
 const el=node('div','bubble '+(m.author===state.id?'mine':''),row(portrait(m.author),sm(nickname(m.author)+' '+(who(m.author).badge||'')+' · '+date(m.ts))),m.original&&sm('Переслано от '+nickname(m.original)),p(m.body));
 if(m.kind!=='text')el.append(btn('▶ Открыть',async()=>{const f=await rpc('media',{room,msg:m.id});const v=node(m.kind);v.controls=true;v.playsInline=true;v.src=f.url;el.append(v);await v.play()},'mini'));
 const reacts=Object.values(m.reacts||{});if(reacts.length)el.append(sm(reacts.join(' ')));
 const actions=node('details','',node('summary','','Реакции и действия'));
 const dest=choose('Куда переслать',state.rooms.filter(x=>x.kind!=='channel'||x.owner===state.id).map(x=>[x.id,x.title]));
 actions.append(div(row(...['❤️','🔥','👍','😂','❄️'].map(text=>mini(text,async()=>{await rpc('react',{msg:m.id,room,text});await update()}))),canPin&&mini(r.pin===m.id?'Открепить':'Закрепить',async()=>{await rpc('pin_msg',{room,msg:m.id});await update()}),dest,mini('Переслать',()=>act('forward',{msg:m.id,room:+dest.value},'Переслано'))));
 el.append(actions);flow.append(el)
 }requestAnimationFrame(()=>flow.scrollTop=bottom?flow.scrollHeight:old)
 }
 async function update(){
 if(!active||refreshing)return;refreshing=true;try{await refresh(false);if(active&&state){if(state.room!==r.id)draw();else paint()}}finally{refreshing=false}
 }
 paint();
 const text=input('Сообщение'),send=primary('Отправить',async()=>{if(!text.value.trim())return;await rpc('send',{room,kind:'text',text:text.value});text.value='';await update();flow.scrollTop=flow.scrollHeight});
 text.onkeydown=e=>{if(e.key==='Enter')send.click()};
 const record=div();
 function release(){clearTimeout(limit);stream?.getTracks().forEach(x=>x.stop());stream=null}
 function controls(){recording=false;record.replaceChildren(row(mini('Микрофон',()=>capture(false)),mini('Видеокружок',()=>capture(true))))}
 async function capture(video){
 if(recording)return;if(!navigator.mediaDevices||!window.MediaRecorder)return say('Запись недоступна на этом устройстве');recording=true;
 try{
 stream=await navigator.mediaDevices.getUserMedia({video:video?{facingMode:'user',width:320,height:320}:false,audio:true});if(!active){release();return}
 const chunks=[];rec=new MediaRecorder(stream,{audioBitsPerSecond:48000,videoBitsPerSecond:360000});rec.ondataavailable=e=>chunks.push(e.data);
 rec.onstop=()=>{release();if(!active)return;
 const type=rec.mimeType.split(';')[0],blob=new Blob(chunks,{type});if(blob.size>2000000||blob.size===0){controls();say('Повторите более короткую запись');return}
 const reader=new FileReader();reader.onload=()=>{if(!active)return;const v=node(video?'video':'audio');v.src=reader.result;v.controls=true;v.playsInline=true;v.style.maxWidth='100%';
 record.replaceChildren(v,row(primary('Отправить запись',async()=>{await rpc('send',{room,kind:video?'video':'audio',url:reader.result});controls();await update()}),mini('Удалить',controls)))};reader.readAsDataURL(blob)};
 rec.start();const stop=()=>{if(rec.state==='recording')rec.stop()};limit=setTimeout(stop,15000);record.replaceChildren(btn('● Остановить · до 15 секунд',stop,'danger'))
 }catch{release();controls();say('Проверьте доступ к камере и микрофону')}
 }
 controls();if(r.kind==='group'||r.owner===state.id)box.append(row(text,send),record);else box.append(sm('Публиковать может только автор канала.'));
 clock=setInterval(()=>{if(!document.hidden&&!flow.querySelector('details[open],video,audio'))update()},6500);
 clean=()=>{active=false;clearInterval(clock);if(rec?.state==='recording')rec.stop();release()};
 return div(title('Чаты'),box)
}
async function credential(enroll){
 if(!window.PublicKeyCredential||!PublicKeyCredential.parseRequestOptionsFromJSON)throw Error('Для ключа доступа нужен современный браузер');
 const {options}=await rpc(enroll?'register_key':'use_key');
 const c=enroll?await navigator.credentials.create({publicKey:PublicKeyCredential.parseCreationOptionsFromJSON(options)}):await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 return c.toJSON()
}
function lockPage(d){
 leave();photos.clear();state=null;
 const pin=input('PIN Beta','password'),code=input('Код аутентификатора');pin.inputMode=code.inputMode='numeric';
 const unlock=async bio=>{await rpc('unlock',{pin:pin.value,code:code.value,response:bio?await credential(false):undefined});await refresh()};
 app.append(node('div','login',card(logo(),h('Подтвердите вход в Beta'),d.pin&&pin,d.otp&&code,primary('Разблокировать',()=>unlock(false)),d.bio&&btn('Ключ устройства',()=>unlock(true)),btn('Другой аккаунт',logout))))
}
async function logout(){
 if(client===beta)await beta.auth.signOut({scope:'local'});
 else if(state&&(state.pin||state.otp))await rpc('lock').catch(()=>{});
 client=beta;entrance()
}
function security(){
 const old=input('Текущий PIN','password'),pin=input('Новый PIN · 6 цифр','password');pin.inputMode=old.inputMode='numeric';
 const otp=div(),code=input('Код из приложения');code.inputMode='numeric';
 if(state.otp)otp.append(code,btn('Отключить второй фактор',()=>act('otp_off',{code:code.value})));
 else otp.append(btn('Настроить второй фактор',async()=>{
 const v=await rpc('otp_start');otp.replaceChildren(sm('Добавьте секрет вручную в приложение-аутентификатор. Не передавайте его другим. Сохраните копию в надёжном месте.'),b(v.secret),code,primary('Подтвердить код',()=>act('otp_on',{code:code.value})))
 }));
 const list=card(h('Сеансы Beta'));
 for(const d of state.devices)list.append(item(b(d.current?'Это устройство':'Другой сеанс'),sm(d.device),sm(date(d.last)),!d.current&&btn('Завершить сеанс Beta',()=>act('revoke',{sid:d.sid}))));
 return div(title('Безопасность'),sm('Эти настройки защищают только Beta. Входы и сеансы основного сайта не меняются.'),card(h('PIN и ключ устройства'),state.pin&&old,pin,btn('Установить PIN',()=>/^\d{6}$/.test(pin.value)?act('pin',{old:old.value,text:pin.value}):say('Введите 6 цифр')),state.pin&&btn('Снять PIN и ключ',()=>act('pin',{old:old.value})),sm('После установки PIN можно добавить ключ доступа. Способ проверки выбирает устройство — лицо, отпечаток или код экрана.'),state.pin&&(state.bio?btn('Удалить ключ',()=>act('bio_off')):btn('Добавить ключ устройства',async()=>act('save_key',{response:await credential(true)}))),(state.pin||state.otp)&&primary('Заблокировать Beta',()=>rpc('lock'))),card(h('Код при входе'),otp),list,btn('Выйти из Beta',logout,'danger'))
}
async function openBeta(){
 try{await rpc('lock');await refresh(true)}catch(e){if(!app.querySelector('.login'))entrance('Повторите вход.');say(e.message)}
}
async function boot(){
 try{
 if((await beta.auth.getSession()).data.session){await openBeta();return}
 entrance()
 }catch{entrance('Не удалось открыть сессию Beta.')}
}
boot();
setInterval(async()=>{if(state&&!document.hidden&&tab!=='chat'&&!refreshing&&!pending){refreshing=true;try{await refresh(false)}finally{refreshing=false}}},30000);
