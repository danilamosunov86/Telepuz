'use strict';
const app=document.querySelector('#app'),toast=document.querySelector('#toast');
const authBase='https://wtphdkargxwapqhiktxt.supabase.co',publicKey='sb_publishable_1fnr1WIn5_ttDYuPDq0Iiw_Kfi-IGz1';
const authClient=(key)=>supabase.createClient(authBase,publicKey,{auth:{storageKey:key,detectSessionInUrl:false,autoRefreshToken:false}});
const beta=authClient('tp-beta18-session');let mainClient;
let client=beta,state=null,tab='inbox',room=1,tokenTimer,clean=()=>{},generation=0,stopped=false,pending=false,refreshing=false;
const arr=x=>x||[],date=x=>new Date(x).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const node=(tag,cls,...kids)=>{const a=document.createElement(tag);if(cls)a.className=cls;a.append(...kids.filter(k=>k!==false&&k!=null));return a};
const div=(...a)=>node('div','stack',...a),row=(...a)=>node('div','row',...a),between=(...a)=>node('div','row between',...a),title=t=>node('h1','',t),h=t=>node('h2','',t),b=t=>node('strong','',t),sm=t=>node('small','',t),p=t=>node('p','',t),card=(...a)=>node('section','',...a),tag=t=>node('span','tag',t),item=(...a)=>node('div','item',...a);
function say(t){const sheet=Array.from(document.querySelectorAll('.sheet20[open]')).pop();if(sheet){let msg=sheet.querySelector('.msg20');if(!msg){msg=sm(t);msg.className='msg20';sheet.prepend(msg)}msg.textContent=t;return}clearTimeout(tokenTimer);toast.textContent=t;tokenTimer=setTimeout(()=>toast.textContent='',4500)}
function btn(t,fn,cls=''){let el=node('button',cls,t);el.type='button';el.onclick=async()=>{if(el.disabled)return;el.disabled=true;try{await fn()}catch(e){say(e.message||'Ошибка')}finally{el.disabled=false}};return el}
const primary=(t,fn)=>btn(t,fn,'pri'),mini=(t,fn)=>btn(t,fn,'mini');
function input(t,type='text'){const e=node('input');e.type=type;e.placeholder=t;e.setAttribute('aria-label',t);return e}
function choose(label,list){const e=node('select');e.setAttribute('aria-label',label);for(const [v,t] of list)e.add(new Option(t,v));return e}
function checkbox(t,checked){const e=input(t,'checkbox');e.checked=!!checked;return node('label','',e,t)}
const icons={profile:'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21a8 7 0 0 1 16 0z',home:'M3 10L12 3l9 7v11h-7v-7h-4v7H3z',premium:'M3 6l5 5 4-7 4 7 5-5-2 12H5zM6 21h12',race:'M3 18l6-12 4 7 3-5 5 10zM3 21h18',shop:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C-1 8 8-3 12 9C25 8 16-3 12 9',chat:'M20 15a9 9 0 1 0-15 3l-2 4 6-2a9 9 0 0 0 11-5M8 11h8M8 14h5',admin:'M12 2l9 4v5q-1 7-9 11Q4 18 3 11V6zM8 11l3 3 5-6',safe:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',event:'M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3'};
function icon(key){const v=document.createElementNS('http://www.w3.org/2000/svg','svg');v.setAttribute('width',23);v.setAttribute('height',23);v.setAttribute('viewBox','0 0 24 24');v.innerHTML='<path d="'+icons[key]+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';return v}
const pages={home:['Обзор','Новости и уведомления',home],profile:['Профиль','Витрина и оформление',profiles19],chat:['Чаты','Беседы и каналы',chats],race:['Игры','Снежная гонка и турнир',games],shop:['Магазин','Аукционы и обмен',shop],event:['Зима','Календарь и задания',winter],premium:['Premium','Цвета, эмодзи и подарки',premium],safe:['Защита','Устройства и вход',security],admin:['Команда','Жалобы и управление',admin]};
function logo(){const img=node('img');img.src='../IMG_0755.png';img.alt='';return node('div','brand',img,'Telepuz',tag('BETA · 0.20.0'))}
function leave(){document.querySelectorAll(".sheet20").forEach(d=>d.close());generation++;document.querySelector('#popPhoto')?.close();clean();clean=()=>{};document.querySelector('#pop')?.remove();app.replaceChildren()}
function entrance(message=''){selected20=null;filter20='all';linked20=null;
 leave();photos.clear();state=null;pane=selected=query='';filter='all';tab='inbox';document.body.className='';const mail=input('Электронная почта','email'),pw=input('Пароль','password');mail.autocomplete='email';pw.autocomplete='current-password';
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
 try{const r=await rpc(cmd,{...args,nonce:crypto.randomUUID()});if(r.room){room=r.room;if(cmd==='room')tab='chat'}await refresh();say(r.notice||notice)}
 finally{pending=false}
}
function move(name){if(name==='profile'&&tab==='edit')selected20=null;tab=name;draw();scrollTo(0,0)}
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
function face(id){return identity19(who(id))}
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
 const main=shell20();
 const content=pages[tab][2]();
 if(tab==='race')gallery20(content);
 if(tab==='shop')content.children[0].after(market19());
 if(tab==='safe')content.children[0].after(privacy19());
 if(tab==='event'&&state.holiday)content.children[0].after(festival19());
 if(tab==='home'){
  const anim=checkbox('Живые обои',localStorage.getItem(pref19('live'))!=='off');
  anim.onchange=()=>{localStorage.setItem(pref19('live'),anim.firstChild.checked?'on':'off');document.body.classList.toggle('live19',anim.firstChild.checked)};
  content.append(anim)
 }
 document.body.classList.toggle('live19',localStorage.getItem(pref19('live'))!=='off');
 main.append(content,sm('Beta 0.20.0 · Отдельные данные и тестовая валюта. Реальных списаний нет.'));
}
function home(){
 const list=node('div','grid');
 for(const [key,[name,desc]] of Object.entries(pages).slice(1)){const link=btn(icon(key),()=>move(key),'cardbtn');link.append(node('span','',name,sm(desc)),b('›'));list.append(link)}
 const notes=card(between(h('События'),mini('Обновить',()=>refresh())));
 for(const n of arr(state.notes).slice(0,6))notes.append(item(n.body,sm(date(n.ts))));
 return div(node('section','hero',tag('ЗИМНИЙ СЕЗОН   /   0.19'),title('Новая эра'),p('Соберите зимнюю коллекцию и откройте награды за опыт.'),primary('Зимний пропуск →',()=>move('event'))),between(btn(face(state.id),editPhoto,'photoButton'),mini('Изменить фото',editPhoto),tag(state.boss?'СОЗДАТЕЛЬ':state.vip?'PREMIUM':'ТЕСТЕР')),list,notes)
}
function premium(){
 const my=who(state.id),to=choose('Для кого',members()),themes=choose('Тема',[['night','Полярная ночь'],['ice','Северное сияние'],['berry','Ягодный закат']]),badge=choose('Значок',['✦','👑','💎','🌙'].map(v=>[v,v])),motion=checkbox('Анимация аватара',my.motion);
 themes.value=my.theme;badge.value=my.badge||'✦';
 return div(title('Premium'),card(h(state.vip?'Активен до '+date(state.until):'30 дней Premium'),p('Темы, анимация аватара и значки. Цвет имени выбирается в профиле, анимированные эмодзи — в чате. Подписку можно подарить другу.'),sm('Тестовый счёт · '+state.stars+' звёзд. Без платежа в Telegram.'),to,primary('Активировать · 150 тестовых ☆',()=>confirm('Premium для '+nickname(to.value)+' на 30 дней за 150 тестовых ☆?')&&act('premium',{target:to.value}))),state.vip&&card(h('Ваш стиль'),themes,badge,motion,btn('Сохранить',()=>act('look',{kind:themes.value,text:badge.value,motion:motion.firstChild.checked,frame:my.frame}))))
}
function winter(){
 const d=new Date(state.day+'T00:00:00Z'),day=d.getUTCDate(),month=d.getUTCMonth(),days=new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate();
 const calendar=node('div','row cal');for(let i=1;i<=days;i++){const str=state.day.slice(0,8)+String(i).padStart(2,'0');calendar.append(node('span','day '+(i===day?'today':''),arr(state.awards).includes('advent'+str)?'✓':i))}
 const tasks=card(h('Задания дня'),sm('Новый день начинается в полночь по Москве.'));
 ['race','chat'].forEach((kind,i)=>{const done=arr(state.awards).includes(kind+state.day),z=btn(done?'Получено':'Забрать 25 ❄',()=>act('task',{kind}));z.disabled=done||!state.tasks[i];tasks.append(between(i?'Написать в чат':'Завершить заезд',z))});
 const clock=h('');function tick(){const n=Math.max(0,Math.floor((Date.UTC(2027,0,1)-10800000-Date.now())/1000));if(!n){clock.textContent='С Новым 2027 годом!';return}clock.textContent=Math.floor(n/86400)+' дн. '+[n/3600,n/60,n].map((x,i)=>String(Math.floor(x)%(i?60:24)).padStart(2,'0')).join(':')}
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
 const head=node('section','control',between(tag(state.boss?'СОЗДАТЕЛЬ':'КОМАНДА'),mini('Обновить',()=>refresh())),title('Админ-панель'),sm('Только Telepuz Beta · 0.20.0'));
 const metrics=row();
 function metric(n,label,key){const x=btn(node('strong','num',n),()=>open(key),'stat');x.append(sm(label));metrics.append(x)}
 if(tabs['Участники'])metric(active.length,'С доступом','Участники');
 if(can('moderate'))metric(queue.length,'Жалобы','Жалобы');
 if(can('audit'))metric(arr(state.stats).reduce((n,x)=>n+Number(x.total),0),'Действия','Журнал');
 if(metrics.children.length)head.append(metrics);
 for(const key of Object.keys(tabs)){const button=btn(key,()=>open(key),key===pane?'pri':'');button.setAttribute('aria-pressed',String(key===pane));bar.append(button)}
 const team=state.rooms.find(x=>x.kind==='staff');
 if(team)head.append(btn('Открыть штаб команды',async()=>{room=team.id;tab='chat';await refresh()}));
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
   if(state.boss&&!x.creator&&x.id!==state.id){body.append(position19(x));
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
  const labels={job19:'Должности',access:'Доступ',code:'Промокод',rights:'Права',mute:'Мут',warn:'Предупреждение',resolve:'Жалоба',credit:'Начисление'};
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
 localStorage.setItem(pref19('read'+room),String(state.rooms.find(x=>x.id===room)?.lastId||0));
 const r=state.rooms.find(v=>v.id===room),rooms=choose('Чат',state.rooms.map(x=>[x.id,(x.kind==='channel'?'◉ ':'# ')+roomName20(x)]));rooms.value=room;rooms.onchange=()=>{room=+rooms.value;refresh()};
 const newroom=node('details','',node('summary','','Создать беседу или канал')),name=input('Название'),kind=choose('Формат',[['group','Группа'],['channel','Канал · пишет только автор']]),closed=checkbox('Только выбранные участники',false);
 const users=members(false).map(([v,n])=>[v,checkbox(n,false)]);
 newroom.append(div(name,kind,closed,...users.map(x=>x[1]),primary('Создать',()=>act('room',{text:name.value,kind:kind.value,privacy:closed.firstChild.checked?'closed':'open',members:users.filter(x=>x[1].firstChild.checked).map(x=>x[0])}))));
 const flow=node('div','messages '+(localStorage.getItem(pref19('room'+room))||'classic')),pin=sm(''),box=card(between(rooms,mini('Обновить',()=>update())),newroom,pin,flow);
 const call=callPanel19(r);box.prepend(theme19());if(r.kind!=='channel')box.prepend(fold('Звонок в беседе',call.panel));
 const canPin=state.boss||state.rights.includes('moderate')||r.owner===state.id;
 let active=true,stream,rec,limit,clock,recording=false,signature='';
 function paint(){
 const sig=JSON.stringify([state.messages,state.pinned]);if(sig===signature)return;signature=sig;
 pin.textContent=state.pinned?'📌 '+state.pinned.slice(0,120):'';
 const bottom=flow.scrollHeight-flow.scrollTop-flow.clientHeight<50,old=flow.scrollTop;flow.replaceChildren();
 if(!state.messages)flow.append(sm('Начните беседу в Beta.'));
 for(const m of arr(state.messages)){
 const el=node('div','bubble '+(m.author===state.id?'mine':''),row(portrait(m.author),sm(nickname(m.author)+' '+(who(m.author).badge||'')+' · '+date(m.ts))),m.original&&sm('Переслано от '+nickname(m.original)),p(m.body));
 if(m.expires){const ms=new Date(m.expires)-Date.now();if(ms<=0)continue;el.append(sm('Исчезнет · '+date(m.expires)));setTimeout(()=>el.remove(),Math.min(ms,86400000))}
 if(who(m.author).duty){const role=tag(who(m.author).duty);role.style.color=who(m.author).tint;el.prepend(role)}
 el.querySelector('small').className='ink-'+who(m.author).color;
 if(m.kind==='poll')el.append(poll19(m));
 if(['✨','💜','🚀','🥶','🎉'].includes(m.body))el.querySelector('p').className='pop19';
 if(['audio','video'].includes(m.kind))el.append(btn('▶ Открыть',async()=>{const f=await rpc('media',{room,msg:m.id});const v=node(m.kind);v.controls=true;v.playsInline=true;v.src=f.url;el.append(v);await v.play()},'mini'));
 const reacts=Object.values(m.reacts||{});if(reacts.length)el.append(sm(reacts.join(' ')));
 const actions=node('details','',node('summary','','Реакции и действия'));
 const dest=choose('Куда переслать',state.rooms.filter(x=>x.kind!=='channel'||x.owner===state.id).map(x=>[x.id,x.title]));
 actions.append(div(row(...['❤️','🔥','👍','😂','❄️'].map(text=>mini(text,async()=>{await rpc('react',{msg:m.id,room,text});await update()}))),canPin&&mini(r.pin===m.id?'Открепить':'Закрепить',async()=>{await rpc('pin_msg',{room,msg:m.id});await update()}),dest,mini('Переслать',()=>act('forward',{msg:m.id,room:+dest.value},'Переслано'))));
 if(m.expires||m.kind==='poll'||r.members){dest.remove();actions.querySelectorAll('button').forEach(z=>{if(['Переслать','Закрепить','Открепить'].includes(z.textContent)&&(z.textContent==='Переслать'||m.expires||m.kind==='poll'))z.remove()})}
 if(m.kind==='text')actions.append(translate19(m.body));
 el.append(actions);flow.append(el)
 }requestAnimationFrame(()=>flow.scrollTop=bottom?flow.scrollHeight:old)
 }
 async function update(){
 if(!active||refreshing)return;refreshing=true;try{await refresh(false);if(active&&state){if(state.room!==r.id)draw();else{paint();localStorage.setItem(pref19('read'+room),String(state.rooms.find(x=>x.id===room)?.lastId||0))}}}finally{refreshing=false}
 }
 paint();
 const text=input('Сообщение'),send=primary('Отправить',async()=>{if(!text.value.trim())return;if(comp.when.value||comp.ttl.value!=='0'){
 const when=comp.when.value?new Date(comp.when.value):null;
 if(when&&when.getTime()<Date.now())return say('Выберите время в будущем');
 await act('timed19',{room,text:text.value,when:when?.toISOString(),ttl:+comp.ttl.value},when?'Запланировано':'Отправлено');return
 }await rpc('send',{room,kind:'text',text:text.value});text.value='';await update();flow.scrollTop=flow.scrollHeight});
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
 const comp=compose19(text,send);controls();if(r.kind!=='channel'||r.owner===state.id)box.append(row(text,send),comp.box,record);else box.append(sm('Публиковать может только автор канала.'));
 clock=setInterval(()=>{if(!document.hidden&&!flow.querySelector('details[open],video,audio'))update()},6500);
 clean=()=>{call.stop();active=false;clearInterval(clock);if(rec?.state==='recording')rec.stop();release()};
 return div(box)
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
 const deep=location.hash.match(/^#post-(\d+)$/);if(deep){tab='feed';linked20=Number(deep[1]);history.replaceState(null,'',location.pathname+location.search)}
 try{await rpc('lock');await refresh(true)}catch(e){if(!app.querySelector('.login'))entrance('Повторите вход.');say(e.message)}
}
async function boot(){
 try{
 if((await beta.auth.getSession()).data.session){await openBeta();return}
 entrance()
 }catch{entrance('Не удалось открыть сессию Beta.')}
}
const fold=(label,...xs)=>node('details','fold19',node('summary','',label),div(...xs));
const pref19=key=>'tp19:'+state.id+':'+key;
const choice19=(label,items,value)=>{const select=choose(label,items);if(items.some(x=>x[0]===value))select.value=value;return select};
const num19=(name,max)=>{const f=input(name,'number');f.min=1;f.max=max;return f};
const xp19=x=>Number(x.xp||0);
function level19(x){
 const xp=xp19(x),meter=node('progress');meter.max=40;meter.value=xp%40;
 return div(between(tag('УРОВЕНЬ '+(1+Math.floor(xp/40))),b(xp+' XP')),meter,sm('До следующего уровня · '+(40-meter.value)+' XP'))
}
function identity19(x){
 const name=b((x.name||x.nick)+' '+(x.badge||''));name.className='ink-'+x.color;
 const rank=x.duty?tag(x.duty):null;if(rank)rank.style.color=x.tint;
 return row(portrait(x.id),div(name,sm('@'+x.nick+' · ID '+(x.num||'—'))),rank)
}
function giftName19(id){
 const g=arr(state.gifts).find(v=>v.id===id),c=state.catalog.find(v=>v.id===g?.sku);
 return c?c.emoji+' '+c.title+' №'+g.serial:'Подарок '+id
}
function profiles19(){
 const pick=choose('Чей профиль',members()),panel=div();
 function renderProfile(){
  const x=who(pick.value),self=x.id===state.id;
  const top=node('section','cover19 '+(x.cover||'polar'),identity19(x),x.about&&p(x.about),x.track&&b('♫ '+x.track),x.bday&&sm('День рождения · '+x.bday.split('-').reverse().join('.')),x.last&&sm('Был в Beta · '+date(x.last)),level19(x));
  panel.replaceChildren(top);
  const gifts=arr(state.gifts).filter(v=>v.owner===x.id),awards=[xp19(x)>=40&&'⭐ Первый уровень пройден',gifts.length&&'🎁 Коллекционер',x.tree?.length>=6&&'🎄 Декоратор',xp19(x)>=200&&'🏆 Зимний чемпион'].filter(Boolean);
  if(self){
   const bio=input('О себе'),music=input('Музыкальный статус · песня и исполнитель'),birthday=input('День рождения · ММ-ДД');
   bio.value=x.about||'';music.value=x.track||'';birthday.value=x.bday||'';bio.maxLength=180;music.maxLength=70;
   const cover=choice19('Обложка',[['polar','Полярная ночь'],['forest','Хвойный лес'],['rose','Зимняя заря'],['sky','Синее небо']],x.cover);
   const color=choice19('Цвет имени',[['auto','Как в теме'],['mint','Мятный'],['peach','Персиковый'],['lilac','Сиреневый']],x.color);
   cover.onchange=()=>top.className='cover19 '+cover.value;
   const save=()=>{if(birthday.value&&!/^\d\d-\d\d$/.test(birthday.value))return say('Введите месяц и день, например 12-31');return act('profile19',{kind:cover.value,text:bio.value,track:music.value,bday:birthday.value,color:color.value},'Профиль сохранён')};
   panel.append(card(h('Мой профиль'),sm('Эти поля видны участникам Beta. Дата указывается без года.'),bio,music,birthday,sm('Обложка'),cover,state.vip?color:sm('Цвет имени доступен с Premium'),primary('Сохранить профиль',save),btn('Изменить аватарку',editPhoto)));
   if(x.job)panel.append(sm('Выговоры · '+x.job.strikes+'   /   Выплата за неделю · '+x.job.pay+' ❄'));
  }else panel.append(blockBtn19(x.id));
  panel.append(card(h('Витрина'),...(awards.length?awards.map(b):[sm('Первые достижения впереди')]),...gifts.map(g=>item(giftName19(g.id)))))
 }
 pick.onchange=renderProfile;renderProfile();
 return div(title('Профили'),pick,panel)
}
function blockBtn19(target){
 const on=arr(state.blockedIds).includes(target);
 return btn(on?'Разблокировать':'Заблокировать',()=>act('block19',{target,kind:on?'off':'on'}))
}
function privacy19(){
 const x=who(state.id),ppl=members(false),select=choose('Кого заблокировать',ppl);
 return card(h('Конфиденциальность'),sm(x.hidden?'Последний визит скрыт':'Участники видят время последнего входа'),btn(x.hidden?'Показывать время визита':'Скрыть время визита',()=>act('privacy19',{hidden:!x.hidden})),fold('Чёрный список · '+arr(state.blockedIds).length,sm('Скрывает сообщения друг друга в Beta и ограничивает обмен, приглашения на дуэли и звонки.'),ppl.length>0&&select,ppl.length>0&&btn('Добавить в список',()=>act('block19',{target:select.value,kind:'on'})),...arr(state.blockedIds).map(id=>between(nickname(id),blockBtn19(id)))),fold('История входов',...arr(state.visits).map(v=>item(b(date(v.ts)),sm(v.device)))))
}
function position19(x){
 const name=input('Название должности'),tint=input('Цвет префикса','color'),pay=num19('Снежинок за неделю',5000),why=input('Причина выговора или снятия');
 name.value=x.duty||'';tint.value=x.tint||'#ffd090';pay.value=x.job?.pay||0;pay.min=0;
 const job=(kind,text)=>act('job19',{target:x.id,kind,text,tint:tint.value,pay:+pay.value});
 return fold('Должность и выплаты',sm('Название и цвет видны в профиле и чате. Права настраиваются отдельно. Для снятия должности очистите название.'),name,tint,sm('За неделю · до 5000 ❄'),pay,primary('Назначить или повысить',()=>job('appoint',name.value)),sm('Последняя выплата · '+(x.job?.last||'нет')),btn('Выплатить зарплату',()=>confirm('Начислить '+(x.job?.pay||0)+' ❄ участнику @'+x.nick+'?')&&job('pay','')),b('Выговоры · '+(x.job?.strikes||0)),why,row(btn('Выговор',()=>job('strike',why.value)),btn('Снять выговор',()=>job('pardon',why.value))))
}
function market19(){
 const mine=arr(state.gifts).filter(v=>v.owner===state.id&&!arr(state.lots).some(l=>l.gift===v.id)),select=choose('Подарок для продажи',mine.map(v=>[v.id,giftName19(v.id)])),price=num19('Цена в снежинках',100000);
 const action=(kind,args)=>act('market19',{kind,...args});
 const sell=kind=>action(kind,{gift:+select.value,price:+price.value});
 const items=arr(state.lots).map(l=>{
  const owner=l.seller===state.id,take=num19('Предложить от '+(l.price+1),100000);
  take.value=l.price+1;
  return item(b(giftName19(l.gift)),sm(nickname(l.seller)+' · '+(l.ends?'Аукцион до '+date(l.ends):'Продажа')),b(l.price+' ❄'),owner?(l.bidder?sm('Уже есть ставка'):btn('Снять с продажи',()=>action('cancel',{lot:l.id}))):l.ends?(l.bidder===state.id?tag('ВЫ ЛИДИРУЕТЕ'):row(take,btn('Сделать ставку',()=>confirm('Зарезервировать '+take.value+' ❄?')&&action('bid',{lot:l.id,price:+take.value})))):primary('Купить за '+l.price+' ❄',()=>confirm('Купить '+giftName19(l.gift)+'?')&&action('take',{lot:l.id})))
 });
 return card(between(h('Маркетплейс'),mini('Обновить торги',()=>refresh())),sm('Только тестовые снежинки. Ставка резервируется до конца торгов или до более высокой ставки. Итог рассчитывается при следующем обновлении.'),mine.length>0?fold('Выставить подарок',select,price,sm('Выставление закроет предложения обмена этим подарком.'),row(btn('Продать',()=>sell('sale')),btn('Аукцион на час',()=>sell('auction')))):sm('Сначала приобретите подарок в магазине.'),...(items.length?items:[sm('Открытых лотов пока нет')]))
}
function challenges19(){
 const self=who(state.id),ppl=members(false),to=choose('Соперник',ppl),labels=['Снежок','Щит','Ветер'],moves=()=>choose('Приём',labels.map((n,i)=>[i,n])),movePick=moves();
 const duel=fold('Снежная дуэль',sm('Щит останавливает снежок, ветер сдувает щит, снежок побеждает ветер. Соперник не видит ваш выбор. Вызов действует сутки.'),ppl.length?div(to,movePick,btn('Бросить вызов',()=>act('duel19',{kind:'challenge',target:to.value,move:+movePick.value}))):sm('Нужен ещё один участник Beta'));
 for(const d of arr(state.duels)){
  const m=moves(),answer=d.opponent===state.id;
  duel.append(item(b(nickname(answer?d.player:d.opponent)),answer&&m,answer&&btn('Ответить на вызов',()=>act('duel19',{kind:'answer',id:d.id,move:+m.value})),btn('Отменить дуэль',()=>act('duel19',{kind:'cancel',id:d.id,move:0}))))
 }
 const water=node('div','water19','🧊'),cast=btn('Забросить удочку',async()=>{
  const res=await rpc('season19',{kind:'cast'});water.replaceChildren(node('span','bobber19','🎣'),sm('Следите за поклёвкой…'));cast.hidden=false;cast.style.display='none';
  const hook=primary('Подсечь!',()=>act('season19',{kind:'catch'}));
  setTimeout(()=>{if(!water.isConnected)return;water.textContent='🐟 Клюёт!';water.append(hook);setTimeout(()=>{if(water.isConnected){water.textContent='Ушла под лёд';cast.style.display=''}},3000)},res.wait)
 });
 return card(level19(self),sm('За день · вход +10 XP, первый улов и заезд по +20 XP, задания и календарь по +15 XP.'),arr(state.awards).includes('daily'+state.day)?tag('БОНУС ПОЛУЧЕН'):primary('Забрать 15 ❄ и 10 XP',()=>act('season19',{kind:'daily'})),fold('Зимняя рыбалка',sm('Подсеките за 3 секунды. Первый улов дня приносит 10 ❄.'),water,cast),duel,fold('Рейтинг по опыту',...state.people.filter(v=>v.active).sort((x,y)=>xp19(y)-xp19(x)).map(v=>between(nickname(v.id),b(xp19(v)+' XP')))))
}
function festival19(){
 const x=who(state.id);let value=x.tree||'';const toys=['⭐','🔴','🔵','🟡','🟣'],tree=node('div','fir19');
 function paint(){
  const fir=node('div','firShape'),coords=[[50,9],[43,30],[58,36],[33,51],[50,55],[65,50],[26,72],[42,78],[55,69],[72,75],[49,40],[60,84]];
  Array.from(value).forEach((c,i)=>{const dot=node('i','',toys[+c-1]);dot.style.left=coords[i][0]+'%';dot.style.top=coords[i][1]+'%';fir.append(dot)});
  tree.replaceChildren(fir,sm(value.length+' из 12 игрушек'))
 }
 paint();const santa=choose('Сюрприз',['🎁','🧸','🎅','🦌','🛷'].map(x=>[x,x]));
 const pass=fold('Зимний пропуск · 10 этапов',level19(x));
 for(let i=1;i<=10;i++){
  const claim=mini(arr(state.awards).includes('pass19_'+i)?'Получено':i*10+' ❄',()=>act('season19',{kind:'pass',tier:i}));
  claim.disabled=xp19(x)<40*i||arr(state.awards).includes('pass19_'+i);pass.append(between(b(40*i+' XP'),claim))
 }
 return card(pass,fold('Моя ёлка',tree,row(...toys.map((n,i)=>mini(n,()=>{value=(value+(i+1)).slice(0,12);paint()}))),row(btn('Убрать игрушку',()=>{value=value.slice(0,-1);paint()}),primary('Сохранить ёлку',()=>act('season19',{kind:'tree',text:value})))),fold('Тайный Санта',sm('Выберите сюрприз для случайной пары. Когда найдётся второй участник, вы оба получите по 30 ❄ и открытке в событиях.'),state.santa?tag(state.santa==='done'?'ОБМЕН ЗАВЕРШЁН':'ИЩЕМ ПАРУ'):div(santa,btn('Участвовать',()=>act('season19',{kind:'santa',text:santa.value})))))
}
function callPanel19(r){
 const panel=div();let live=null;
 const reset=()=>panel.replaceChildren(sm('До 6 участников. Прямое соединение WebRTC может раскрыть IP собеседникам. Выход из чата завершит звонок.'),row(btn('Голосовая комната',()=>join(false)),btn('Видеозвонок',()=>join(true))));
 async function join(video){
  if(live)return;
  if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)return say('В этом браузере звонки недоступны');
  const session={},peers=new Map(),grid=node('div','peers19'),status=sm('Подключение…');
  let stream,connection,timer,since=0,errors=0;
  const active=()=>live===session;
  const send=(kind,extra={})=>rpc('call19',{room:r.id,kind,connection,...extra});
  function remove(key){const p=peers.get(key);if(p){p.pc.close();p.tile.remove();peers.delete(key)}}
  function leaveCall(){
   if(!active())return;
   window.removeEventListener('pagehide',leaveCall);live=null;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());
   for(const key of peers.keys())remove(key);
   if(connection&&state)send('leave').catch(()=>{});
   reset()
  }
  session.stop=leaveCall;live=session;window.addEventListener('pagehide',leaveCall,{once:true});
  const exit=btn('Выйти из звонка',leaveCall,'danger');panel.replaceChildren(status,exit);
  function tile(id,mine=false){
   const media=node('video');media.playsInline=true;media.autoplay=true;media.muted=mine;
   const start=mini('Включить звук',()=>media.play());start.hidden=true;
   media.onplaying=()=>start.hidden=true;
   const label=sm(nickname(id)),box=div(label,media,start);grid.append(box);return {media,tile:box,label,start}
  }
  async function connect(person){
   const key=person.conn;
   const pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]});
   const entry={...tile(person.uid),pc,ice:[]};peers.set(key,entry);
   const signal=payload=>send('signal',{to:key,payload});
   pc.onicecandidate=e=>{if(active()&&e.candidate)signal({candidate:e.candidate.toJSON()}).catch(()=>{})};
   pc.ontrack=e=>{entry.media.srcObject=e.streams[0];entry.media.play().catch(()=>entry.start.hidden=false)};
   pc.onconnectionstatechange=()=>{entry.label.textContent=nickname(person.uid)+(pc.connectionState==='connected'?' · в эфире':pc.connectionState==='failed'?' · нет связи':' · подключение')};
   for(const t of stream.getTracks())pc.addTrack(t,stream);
   if(!video&&person.video)pc.addTransceiver('video',{direction:'recvonly'});
   entry.signal=signal;
   if(connection<key){
    await pc.setLocalDescription(await pc.createOffer());
    await signal({description:pc.localDescription.toJSON()})
   }
  }
  async function sync(data){
   if(!active())return;
   try{
    data=data||await send('sync',{since});if(!active())return;
    const people=arr(data.peers);
    for(const key of peers.keys())if(!people.some(x=>x.conn===key))remove(key);
    for(const person of people){if(!active())return;if(!peers.has(person.conn))await connect(person)}
    for(const ev of arr(data.signals)){
     const entry=peers.get(ev.src);since=Math.max(since,ev.id);if(!entry)continue;
     const {pc,ice,signal}=entry,{candidate,description}=ev.payload;
     if(description){
      if(!['answer','offer'].includes(description.type))continue;
      await pc.setRemoteDescription(description);
      for(const c of ice.splice(0))await pc.addIceCandidate(c);
      if(description.type==='offer'){await pc.setLocalDescription(await pc.createAnswer());await signal({description:pc.localDescription.toJSON()})}
     }else if(candidate){if(pc.remoteDescription)await pc.addIceCandidate(candidate);else ice.push(candidate)}
    }
    status.textContent=people.length?'В комнате · '+(people.length+1):'Вы в эфире. Ждём других участников…';errors=0
   }catch(e){if(++errors>=3){leaveCall();say(e.message);return}status.textContent='Восстанавливаем соединение…'}
   if(active())timer=setTimeout(()=>sync(),1800)
  }
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true,video:video?{width:480,height:360,facingMode:'user'}:false});
   if(!active()){stream.getTracks().forEach(t=>t.stop());return}
   const res=await send('join',{video});connection=res.connection;
   if(!active()){send('leave').catch(()=>{});return}
   const mine=tile(state.id,true);mine.media.srcObject=stream;
   const toggle=(track,caption)=>{const z=btn(caption+' · вкл',()=>{track.enabled=!track.enabled;z.textContent=caption+(track.enabled?' · вкл':' · выкл')});return z};
   panel.replaceChildren(status,grid,row(toggle(stream.getAudioTracks()[0],'Микрофон'),video&&toggle(stream.getVideoTracks()[0],'Камера'),exit));sync(res)
  }catch(e){leaveCall();say(e.message)}
 }
 reset();return {panel,stop:()=>live?.stop(),active:()=>!!live}
}
function poll19(m){
 const box=div(sm('Анонимный опрос · можно изменить голос'));
 arr(m.options).forEach((v,i)=>box.append(btn((m.voted===i+1?'✓ ':'')+v+' · '+(m.counts?.[i+1]||0),async()=>{await rpc('vote19',{room,msg:m.id,choice:i+1});await refresh(false);if(tab==='chat'&&box.isConnected){const fresh=arr(state.messages).find(x=>x.id===m.id);if(fresh)box.replaceWith(poll19(fresh))}})));
 return box
}
function translate19(text){
 const target=choose('Язык перевода',[['ru','Русский'],['en','English'],['de','Deutsch'],['es','Español'],['fr','Français'],['tr','Türkçe']]),output=p('');
 const translate=btn('Перевести',async()=>{
  const from=/[а-яё]/i.test(text)?'ru':'en',to=target.value;
  if(window.Translator&&from!==to){
   try{const t=await Translator.create({sourceLanguage:from,targetLanguage:to});output.textContent=await t.translate(text);t.destroy();return}catch{}
  }
  const link=node('a','ok','Открыть Яндекс Переводчик ↗');link.target='_blank';link.rel='noopener noreferrer';link.href='https://translate.yandex.ru/?lang='+to+'&text='+encodeURIComponent(text);
  link.onclick=e=>{if(!confirm('Отправить текст этого сообщения в Яндекс Переводчик?'))e.preventDefault()};
  output.replaceChildren(sm('Локальный перевод недоступен. По ссылке текст будет передан Яндексу.'),link)
 });
 if(/[а-яё]/i.test(text))target.value='en';
 return div(target,translate,output)
}
function compose19(text,send){
 const when=input('Когда отправить','datetime-local'),ttl=choose('Удалить через',[['0','Не удалять'],['60','Через минуту'],['3600','Через час'],['86400','Через сутки']]);
 const q=input('Вопрос'),answers=node('textarea');answers.placeholder='Варианты ответов, каждый с новой строки';answers.rows=4;
 const extra=fold('Таймер и отложенная отправка',sm('Укажите местное время в пределах 30 дней или оставьте пустым для отправки сейчас.'),when,ttl,...arr(state.queued).map(m=>item(sm(date(m.ts)),p(m.body),mini('Отменить отправку',()=>act('unschedule19',{room,msg:m.id})))));
 when.oninput=ttl.onchange=()=>send.textContent=when.value?'Запланировать':ttl.value==='0'?'Отправить':'Отправить с таймером';
 return {when,ttl,box:div(extra,fold('Создать анонимный опрос',q,answers,primary('Опубликовать опрос',()=>act('poll19',{room,text:q.value,options:answers.value.split('\n')}))),state.vip&&row(...['✨','💜','🚀','🥶','🎉'].map(e=>btn(e,()=>{text.value+=e;text.focus()},'pop19'))))}
}
function theme19(){
 const key=pref19('room'+room),pick=choice19('Оформление беседы',[['classic','Как в приложении'],['plum','Ежевика'],['ocean','Океан'],['spruce','Хвоя']],localStorage.getItem(key));
 pick.onchange=()=>{localStorage.setItem(key,pick.value);document.querySelector('.messages').className='messages '+pick.value};
 return pick
}

Object.assign(icons,{
 feed:'M3 4h18v16H3zM7 8h4v4H7zM14 8h3m-3 4h3M7 16h10',
 calls:'M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4Q6 23 3 6Z',
 race:'M7 6h10c5 0 7 17 2 13l-4-4H9l-4 4C0 23 2 6 7 6ZM6 11h4m-2-2v4m7-3h.3m2 2h.3',
 profile:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 menu:'M4 6h16M4 12h16M4 18h16',write:'M13 5H4v15h15v-9M9 15l4-1 9-9-3-3-9 9Z',
 heart:'M12 21C-8 8 7-2 12 7c5-9 20 1 0 14Z',save:'M6 3h12v18l-6-4-6 4Z',
 share:'M8 11l9-5M8 13l9 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0'
});
const dock20=['inbox','feed','calls','race','profile'];
Object.assign(pages,{inbox:['Чаты','',inbox20],feed:['Лента','',feed20],calls:['Звонки','',calls20],profile:['Профиль','',profile20],edit:['Настройки профиля','',profiles19],people:['Участники','',people20]});
let selected20=null,filter20='all',linked20=null;
const social=(kind,args={})=>rpc('social20',{kind,...args});
function tool20(key,label,fn,count){
 const z=btn(icon(key),fn,'tool20');z.setAttribute('aria-label',label);z.title=label;if(count!=null)z.append(String(count));return z
}
function pop20(label,...kids){
 const d=node('dialog','sheet20',between(h(label),mini('Закрыть',()=>d.close())),...kids);
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();return d
}
function menu20(){
 const box=div();const d=pop20('Telepuz · Beta 0.20.0',box);
 for(const key of ['home','people','shop','event','premium','safe','admin']){
  box.append(btn(row(icon(key==='people'?'profile':key),pages[key][0]),()=>{d.close();move(key)}))
 }
}
function shell20(){
 const bar=node('nav');bar.setAttribute('aria-label','Разделы');
 for(const k of dock20){
  const active=k===tab||(tab==='chat'&&k==='inbox')||(tab==='edit'&&k==='profile');
  const z=btn(pages[k][0],()=>{selected20=null;linked20=null;move(k)},active?'on':'');
  if(active)z.setAttribute('aria-current','page');z.prepend(icon(k==='inbox'?'chat':k));bar.append(z)
 }
 const tools=row();
 if(tab==='feed')tools.append(tool20('bell','События',()=>move('home')));
 if(tab==='inbox')tools.append(tool20('write','Новый чат',new20));
 tools.append(tool20('menu','Меню',menu20));
 const brand=title(tab==='inbox'?'Telepuz':pages[tab][0]);
 if(tab==='inbox'){const logo=node('img');logo.src='../IMG_0755.png';logo.alt='';brand.prepend(logo)}
 const header=node('header','',brand,tools);
 if(!dock20.includes(tab))header.prepend(mini('‹ Назад',()=>move(tab==='edit'?'profile':'inbox')));
 const main=node('main');app.append(header,bar,main);return main
}
function profileOf(id){selected20=id;move('profile')}
function name20(id){return who(id).name||nickname(id)}
function people20(){
 const q=input('Поиск по имени или нику'),list=card();
 const paint=()=>{
  list.replaceChildren();
  for(const [id,n] of members())if((name20(id)+n).toLowerCase().includes(q.value.toLowerCase()))list.append(btn(row(portrait(id),name20(id),sm(n)),()=>profileOf(id)));
  if(!list.childElementCount)list.append(sm('Никого не нашли'))
 };q.oninput=paint;paint();return div(q,list)
}
async function openRoom20(id,call=false){
 const gen=generation,next=await rpc('state',{room:id});if(gen!==generation)return;
 state=next;room=next.room;move('chat');
 if(call){const f=document.querySelector('main details.fold19');if(f){f.open=true;f.scrollIntoView({block:'center'})}}
}
async function dm20(target){const r=await social('dm',{target});await openRoom20(r.room)}
function new20(){
 const people=members(false),pick=choose('Собеседник',people);
 const d=pop20('Новый чат',people.length?div(pick,primary('Написать лично',()=>dm20(pick.value))):sm('Личный чат станет доступен, когда в Beta войдёт второй участник.'),
 btn('Создать беседу или канал',async()=>{await openRoom20(1);const form=document.querySelector('main details:not(.fold19)');if(form){form.open=true;form.querySelector('input')?.focus()}}))
}
function roomName20(r){return r.kind==='direct'?name20(arr(r.members).find(x=>x!==state.id)):r.title}
function inbox20(){
 const q=input('Поиск','search'),stories=node('div','stories20'),tabs=row(),list=card();list.className='rooms20';tabs.className='tabs20';
 const mine=arr(state.stories).filter(s=>s.author===state.id);
 const add=btn(div(portrait(state.id),sm('Моя')),()=>compose20(true),'story20 add20');stories.append(add);
 for(const id of new Set(arr(state.stories).map(x=>x.author)))stories.append(btn(div(portrait(id),sm(id===state.id?'Смотреть':name20(id).split(' ')[0])),()=>story20(id),'story20'));
 if(!mine.length&&!arr(state.stories).length)stories.append(sm('Поделитесь первой историей на 24 часа'));
 let folder=0;
 function paint(){
  list.replaceChildren();[...tabs.children].forEach((el,i)=>el.classList.toggle('on',i===folder));
  for(const r of state.rooms){
   const f=r.kind==='channel'?3:r.kind==='direct'?1:2;
   if((folder&&folder!==f)||!(roomName20(r)+' '+(r.preview||'')).toLowerCase().includes(q.value.trim().toLowerCase()))continue;
   const face=f===1?portrait(r.members.find(x=>x!==state.id)):node('span','avatar group20',icon(f===3?'feed':'chat'));
   const stamp=div(r.stamp&&sm(date(r.stamp).slice(-5)));
   if(r.sender&&r.sender!==state.id&&localStorage.getItem(pref19('read'+r.id))!==String(r.lastId))stamp.append(node('span','dot20','Новое'));
   const z=btn(row(face,div(b(roomName20(r)),sm((f===2&&r.sender?name20(r.sender)+': ':'')+(r.preview||'Начните общение'))),stamp),()=>openRoom20(r.id),'chat20');list.append(z)
  }
  if(!list.childElementCount)list.append(div(sm(q.value?'Совпадений нет':'Здесь пока нет чатов'),btn('Новый чат',new20)))
 }
 ;['Все','Личные','Группы','Каналы'].forEach((t,i)=>tabs.append(btn(t,()=>{folder=i;paint()})));
 q.oninput=paint;paint();let sig=JSON.stringify(state.rooms),busy=false;
 const tick=setInterval(async()=>{if(document.hidden||busy||document.querySelector('dialog'))return;busy=true;try{const old=JSON.stringify(state.stories);await refresh(false);if(!list.isConnected)return;if(old!==JSON.stringify(state.stories)&&!q.value&&!folder)draw();else if(sig!==JSON.stringify(state.rooms)){sig=JSON.stringify(state.rooms);paint()}}finally{busy=false}},12000);clean=()=>clearInterval(tick);
 return div(q,stories,tabs,list)
}
function calls20(){
 const box=card(h('Позвонить в беседе'),sm('Откройте комнату и выберите голосовой или видеозвонок.'));
 for(const r of state.rooms.filter(v=>v.kind!=='channel'))box.append(btn(row(icon('calls'),roomName20(r)),()=>openRoom20(r.id,true)));
 return box
}
function img20(photo){const img=node('img','snap20');img.src='data:image/jpeg;base64,'+photo;img.alt='Фотография';img.loading='lazy';return img}
function compose20(story=false){
 const file=input('Фотография','file'),body=node('textarea'),preview=div(),nonce=crypto.randomUUID();
 file.accept='image/*';body.placeholder=story?'Подпись к истории':'Что нового?';body.maxLength=1800;
 let photo=null,seq=0;
 const send=primary('Опубликовать',async()=>{
  if(!body.value.trim()&&!photo)return say('Напишите текст или добавьте фотографию');
  await social('write',{text:body.value,photo,story,nonce});d.close();filter20='all';linked20=null;await refresh();say('Опубликовано')
 });
 file.onchange=async()=>{
  const id=++seq;photo=null;preview.replaceChildren();const f=file.files[0];if(!f)return;
  send.disabled=true;const pic=new Image(),url=URL.createObjectURL(f);
  try{
   pic.src=url;await pic.decode();if(id!==seq)return;
   for(const size of [1280,960,720,480]){
    const c=node('canvas'),s=Math.min(1,size/Math.max(pic.width,pic.height));c.width=Math.max(1,pic.width*s);c.height=Math.max(1,pic.height*s);c.getContext('2d').drawImage(pic,0,0,c.width,c.height);
    const v=c.toDataURL('image/jpeg',.81).split(',')[1];if(v.length<=360000){photo=v;break}
   }
   if(!photo)throw Error();preview.append(img20(photo))
  }catch{file.value='';preview.append(sm('Не удалось открыть фото. Выберите другой файл.'))}finally{URL.revokeObjectURL(url);if(seq===id)send.disabled=false}
 };
 const d=pop20(story?'Новая история':'Новая запись',sm('Увидят участники Beta'+(story?' в течение 24 часов.':'.')),body,file,preview,send)
}
async function story20(id){
 const data=await social('feed',{target:id,story:true}),items=arr(data.items);if(!items.length)return say('История уже недоступна');
 let i=0;const box=div(),d=pop20(name20(id),box);
 function paint(){
  const x=items[i];box.replaceChildren(div(sm(date(x.ts)),x.photo&&img20(x.photo),p(x.body),between(sm((i+1)+' / '+items.length),btn('Далее',()=>{if(++i===items.length)d.close();else paint()})),(state.id===id||staffMod20())&&btn('Удалить историю',async()=>{if(confirm('Удалить историю?')){await social('delete',{id:x.id});d.close();await refresh()}})))
 }paint()
}
const staffMod20=()=>state.boss||arr(state.rights).includes('moderate');
async function comments20(x,amount){
 const list=div(),field=input('Ваш комментарий');field.maxLength=600;
 const load=async()=>{
  const data=await social('comments',{id:x.id});list.replaceChildren();
  for(const c of arr(data.items))list.append(item(b(name20(c.author)),p(c.body),(c.author===state.id||x.author===state.id||staffMod20())&&mini('Удалить',async()=>{await social('remove',{id:x.id,comment:c.id});x.replies--;amount();await load()})));
  if(!list.childElementCount)list.append(sm('Станьте первым комментатором'))
 };
 const send=primary('Отправить',async()=>{if(!field.value.trim())return;await social('comment',{id:x.id,text:field.value});field.value='';x.replies++;amount();await load()});
 await load();pop20('Комментарии',list,field,send)
}
function post20(x){
 const box=card();box.className='post20';
 const head=between(btn(row(portrait(x.author),div(b(name20(x.author)),sm(date(x.ts)))),()=>profileOf(x.author),'plain20'));
 if(x.author===state.id||staffMod20())head.append(mini('Удалить',async()=>{if(confirm('Удалить запись?')){await social('delete',{id:x.id});linked20=null;await refresh()}}));
 const controls=between();
 function actions(){
  const toggle=async(kind,key)=>{
   await social(kind,{id:x.id,on:!x[key]});x[key]=!x[key];if(kind==='like')x.likes+=x[key]?1:-1;actions()
  };
  const like=tool20('heart','Нравится',()=>toggle('like','liked'),x.likes),save=tool20('save','Сохранить',()=>toggle('save','saved'));
  like.classList.toggle('filled',x.liked);save.classList.toggle('filled',x.saved);
  controls.replaceChildren(like,tool20('chat','Комментарии',()=>comments20(x,actions),x.replies),tool20('share','Поделиться',async()=>{
   const url=new URL(location.href);url.hash='post-'+x.id;
   if(navigator.share){try{await navigator.share({url:url.href})}catch(e){if(e.name!=='AbortError')throw e}}
   else{await navigator.clipboard.writeText(url.href);say('Ссылка скопирована')}
  }),save)
 }
 actions();box.append(head);if(x.body)box.append(p(x.body));if(x.photo)box.append(img20(x.photo));box.append(controls);return box
}
function stream20(opts){
 const box=div(),more=btn('Показать ещё',load);let before=null;
 async function load(){
  const data=await social('feed',{...opts,before});if(!box.isConnected)return;
  more.remove();const items=arr(data.items);
  for(const x of items){box.append(post20(x));before=x.id}
  if(!box.childElementCount)box.append(card(h(opts.filter==='friends'?'Подпишитесь на друзей':'Здесь пока нет записей'),opts.filter==='friends'?btn('Найти участников',()=>move('people')):sm('Здесь появятся публикации участников Beta.')));
  if(items.length===5)box.append(more)
 }
 box.append(more);queueMicrotask(()=>{if(box.isConnected)more.click()});return box
}
function feed20(){
 const tabs=node('div','tabs20');
 for(const [k,v] of [['friends','Друзья'],['all','Для вас'],['saved','Сохранённые']])tabs.append(btn(v,()=>{filter20=k;linked20=null;draw()},!linked20&&filter20===k?'on':''));
 return div(tabs,btn(row(portrait(state.id),sm('Что нового?'),icon('write')),()=>compose20(),'composer20'),linked20&&btn('Все записи',()=>{linked20=null;draw()}),stream20(linked20?{id:linked20}:{filter:filter20}))
}
function profile20(){
 const id=selected20||state.id,x=who(id),self=id===state.id,counts=state.counts?.[id]||[0,0],sub=arr(state.following).includes(id);
 const top=node('section','bio20 '+(x.cover||'polar'),node('div','mount20'),self?btn(portrait(id),editPhoto,'photoButton'):portrait(id),h(name20(id)),sm(nickname(id)),x.duty&&node('span','rank20',x.duty),x.about&&p(x.about),x.track&&sm('♫ '+x.track),x.bday&&sm('День рождения · '+x.bday.split('-').reverse().join('.')),x.last&&sm('Был в Beta · '+date(x.last)));
 const stats=node('div','stats20');
 function stat(n,title,fn){stats.append(btn(div(b(String(n)),sm(title)),fn,'plain20'))}
 if(self)stat(arr(state.following).length,'Подписки',()=>{const l=arr(state.following),d=pop20('Подписки',l.length?div(...l.map(v=>btn(name20(v),()=>{d.close();profileOf(v)}))):sm('Пока нет подписок'),btn('Все участники',()=>{d.close();move('people')}))});
 stat(counts[1],'Фото',()=>pop20('Фотографии',stream20({target:id,filter:'photos'})));stat(counts[0],'Записи',()=>pop20('Записи',stream20({target:id})));
 top.append(stats);
 if(self)top.append(btn('Изменить профиль',()=>move('edit')));
 else top.append(row(primary(sub?'Отписаться':'Подписаться',()=>act('social20',{kind:'follow',target:id,on:!sub})),btn('Написать',()=>dm20(id))),blockBtn19(id));
 const gifts=arr(state.gifts).filter(g=>g.owner===id),grid=node('div','gifts20');
 for(const g of gifts){const name=giftName19(g.id);grid.append(btn(Array.from(name)[0],()=>pop20('Коллекция',p(name)),'gift20'));grid.lastChild.setAttribute('aria-label',name)}
 const collection=card(between(h(self?'Мои подарки':'Подарки'),mini('Магазин',()=>move('shop'))),gifts.length?grid:sm('Здесь появится коллекция подарков.'));
 const gallery=node('div','gifts20');
 if(counts[1])social('feed',{target:id,filter:'photos'}).then(d=>arr(d.items).forEach(o=>gallery.append(btn(img20(o.photo),()=>pop20('Фотография',img20(o.photo),p(o.body)),'plain20')))).catch(()=>gallery.append(sm('Фото недоступны')));
 return div(top,collection,card(h('Фотографии'),counts[1]?gallery:sm('Здесь появятся фотографии из записей.'),self&&btn('Добавить запись',()=>compose20())),card(h('Достижения'),level19(x),xp19(x)>=200&&b('🏆 Зимний чемпион'),gifts.length>0&&b('🎁 Коллекционер'),x.tree?.length>=6&&b('🎄 Декоратор')),btn('Все участники',()=>move('people')),stream20({target:id}))
}
function gallery20(content){
 const challenge=challenges19(),hero=content.children[0],rank=content.children[1],duel=challenge.querySelectorAll('details')[1];
 const tiles=div(),podium=node('div','gifts20');
 const tile=(title,sub,n,fn)=>tiles.append(btn(div(h(title),node('span','play20',sub)),fn,'tile20 t'+n));
 tile('Снежная гонка','▶  Играть',0,race);
 tile('Crash','На основном сайте ↗',1,()=>{const a=node('a','','Перейти в Telepuz ↗');a.href='../';a.target='_blank';a.rel='noopener';pop20('Crash',p('Откройте «Игры» в основной версии. Там свой баланс снежков.'),a)});
 tile('Снежная дуэль','▶  Играть',2,()=>{duel.open=true;duel.scrollIntoView({block:'center'})});
 arr(state.best).slice(0,3).forEach((v,i)=>podium.append(btn(div(portrait(v.uid),sm(['🥇','🥈','🥉'][i]+' '+name20(v.uid)),b(v.points+' очк.')),()=>profileOf(v.uid))));
 content.prepend(between(btn('❄ '+state.snow+'  ＋',()=>move('shop')),btn('☆ '+state.stars+'  ＋',()=>move('premium'))),tiles,card(h('Топ недели'),podium.childElementCount?podium:sm('Завершите первый заезд недели.')));
 hero.after(challenge)
}

boot();
setInterval(async()=>{if(state&&!document.hidden&&tab!=='chat'&&tab!=='inbox'&&!refreshing&&!pending){refreshing=true;try{await refresh(false)}finally{refreshing=false}}},30000);
