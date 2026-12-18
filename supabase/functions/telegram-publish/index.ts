const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const owner="db28fab9-cb0c-4407-861a-0c1e0b348e59";
const channel="TelepuzOfficial";
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return reply({error:"Method"},405);
 try {
 const base=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY"), service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), token=Deno.env.get("TELEGRAM_BOT_TOKEN");
 if(!base||!anon||!service||!token)return reply({error:"Configuration unavailable"},503);
 const headers={Authorization:req.headers.get("Authorization")||"",apikey:anon};
 const auth=await fetch(base+"/auth/v1/user",{headers});
 if(!auth.ok)return reply({error:"Unauthorized"},401);
 if((await auth.json()).id!==owner)return reply({error:"Forbidden"},403);
 const profile=await fetch(base+"/rest/v1/profiles?select=admin,banned&id=eq."+owner,{headers});
 if(!profile.ok)return reply({error:"Forbidden"},403);
 const p=(await profile.json())[0];
 if(p?.admin!==true||p.banned!==false)return reply({error:"Forbidden"},403);
 const db=base+"/rest/v1/telegram_publications";
 const privileged={Authorization:"Bearer "+service,apikey:service,"Content-Type":"application/json"};
 const type=req.headers.get("content-type")||"";
 let destination:unknown;let action:string, key:string, body:string, photo:File|null=null;
 if(type.includes("multipart/form-data")){
 const f=await req.formData();destination=f.get("channel");action=String(f.get("action")||"publish");key=String(f.get("request_key")||"");body=String(f.get("text")||"");const file=f.get("photo");if(file instanceof File)photo=file;
 }else{const j=await req.json();destination=j.channel;action=j.action;key=j.request_key;body=j.text;}
 if(action==="history"){const r=await fetch(db+"?select=*&order=created_at.desc&limit=100",{headers:privileged});return r.ok?reply({ok:true,items:await r.json()}):reply({error:"History unavailable"},503);}
 if(destination!==channel)return reply({ok:false,error:"Обновите Telepuz и проверьте канал перед отправкой."},409);
 const album=action==="winter017";
 if(album){
   if(body!=="🎄 Новогоднее обновление Telepuz 0.17.0\n\nДрузья, в Telepuz появился кошелёк! В нём вас ждут пять новинок.\n\n❄️ Ежедневные награды\nЗабирайте снежинки каждый день. В первый день получите 5, а на седьмой подряд — 50!\n\n🎟 Промокоды\nСледите за новостями канала и активируйте коды в кошельке.\n\n💸 Переводы\nОткройте профиль друга, чтобы отправить ему снежинки.\n\n🎁 Коллекционные подарки\nУ каждого подарка свой номер, а тираж ограничен. Дарите друзьям или выставляйте в профиле.\n\n🌟 Полярная звезда — 10 ❄️\n🦊 Северный лис — 35 ❄️\n💎 Лунный кристалл — 75 ❄️\n👑 Ледяная корона — 150 ❄️\n\n📜 История операций\nПроверяйте начисления, покупки, переводы и операции в Crash.\n\nОткройте «Настройки» → «Кошелёк и подарки» и заберите первую награду!\n\nОбновление уже на сайте и в приложении Android. Переустанавливать APK не нужно.\n\n🔗 https://danilamosunov86.github.io/Telepuz/\n\n💜 С любовью, команда Telepuz!\n\n#Telepuz #Обновление #НовыйГод #Telepuz0170")return reply({error:"Release text mismatch"},400);
   key="release:0.17.0:TelepuzOfficial";action="publish";photo=null;
 }else if(action==="announce"){
 const release=await fetch("https://raw.githubusercontent.com/danilamosunov86/Telepuz/main/telegram-release.json",{cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!release.ok)return reply({error:"Release manifest unavailable"},503);
 const manifest=await release.json();
 if(manifest.enabled!==true)return reply({ok:true,skipped:true});
 if(typeof manifest.version!=="string"||!/^\d+\.\d+\.\d+$/.test(manifest.version)||typeof manifest.text!=="string")return reply({error:"Invalid release manifest"},503);
 key="release:"+manifest.version;body="Telepuz "+manifest.version+"\n\n"+manifest.text;photo=null;action="publish";
 const existing=await fetch(db+"?request_key=eq."+encodeURIComponent(key),{headers:privileged});
 if(!existing.ok)return reply({error:"History unavailable"},503);
 const previous=(await existing.json())[0];
 if(previous)return reply({ok:true,skipped:true,publication:previous});
 }else if(typeof key==="string"&&key.startsWith("release:"))return reply({error:"Use announce action"},400);
 if(action!=="publish"||typeof key!=="string"||!album&&! /^(manual:[0-9a-f-]{36}|release:[0-9]+\.[0-9]+\.[0-9]+)$/.test(key)||typeof body!=="string")return reply({error:"Invalid request"},400);
 if((!photo&&!body.trim())||body.length>(photo?1024:4096)|| (photo&&(photo.size===0||photo.size>10*1024*1024||!["image/jpeg","image/png"].includes(photo.type))))return reply({error:"Invalid text or photo"},400);
 if(photo&&key.startsWith("release:"))return reply({error:"Release must be text"},400);
 const tg=async(method:string,payload:object|FormData)=>await fetch("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",...(payload instanceof FormData?{body:payload}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}),signal:AbortSignal.timeout(45000)});
 const bot=await (await tg("getMe",{})).json();
 if(!bot.ok||bot.result?.username?.toLowerCase()!=="telepuzofficialbot")return reply({error:"Bot identity not verified"},503);
 const chat=await (await tg("getChat",{chat_id:"@"+channel})).json();
 if(!chat.ok||chat.result?.type!=="channel"||chat.result?.username?.toLowerCase()!==channel.toLowerCase()||!Number.isSafeInteger(chat.result?.id))return reply({error:"Канал @TelepuzOfficial не подтверждён."},503);
 const chatId=chat.result.id;
 const member=await (await tg("getChatMember",{chat_id:chatId,user_id:bot.result.id})).json();
 if(!member.ok||member.result?.status!=="administrator"||!member.result.can_post_messages)return reply({error:"У @TelepuzOfficialBot нет права публикации в @TelepuzOfficial."},503);
 let albumForm:FormData|undefined;
 if(album){
   const media=async(ext:string,hash:string)=>{
    const r=await fetch("https://danilamosunov86.github.io/Telepuz/winter-017."+ext,{redirect:"error",signal:AbortSignal.timeout(18000)});
    if(!r.ok)throw Error("Unavailable");
    const buf=await r.arrayBuffer();
    const actual=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buf)),n=>n.toString(16).padStart(2,"0")).join("");
    if(actual!==hash)throw Error("Media mismatch");
    return new Blob([buf],{type:ext==="png"?"image/png":"video/mp4"})
   };
   const [banner,movie]=await Promise.all([media("png","a29b8a6b1380bcdfa8602d33ef3be9c99f752980ebbfb13db3fcd68baa50c1c7"),media("mp4","ddb671eaa0c0a054937fb0092c70cbe6a17f5cf1b8d84b0f698f53c75224bfdf")]);
   albumForm=new FormData();albumForm.set("chat_id",String(chatId));
   albumForm.set("media",JSON.stringify([{type:"photo",media:"attach://banner",caption:body},{type:"video",media:"attach://movie",width:720,height:1280,duration:44,supports_streaming:true}]));
   albumForm.set("banner",banner,"winter.png");albumForm.set("movie",movie,"winter.mp4");
 }
 const claim=await fetch(db+"?on_conflict=request_key",{method:"POST",headers:{...privileged,Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({request_key:key,body,channel_username:channel,has_photo:album||!!photo})});
 if(!claim.ok)return reply({error:"Cannot reserve publication"},503);
 const rows=await claim.json();
 if(!rows.length){const prior=await fetch(db+"?request_key=eq."+encodeURIComponent(key),{headers:privileged});if(!prior.ok)return reply({error:"History unavailable"},503);return reply({ok:false,duplicate:true,publication:(await prior.json())[0]},409);}
 const id=rows[0].id;
 let status="unknown",messageId=null;
 try{
 let response:Response;
 if(albumForm)response=await tg("sendMediaGroup",albumForm);
 else if(photo){const form=new FormData();form.set("chat_id",String(chatId));form.set("caption",body);form.set("photo",photo,photo.type==="image/png"?"photo.png":"photo.jpg");response=await tg("sendPhoto",form);}
 else response=await tg("sendMessage",{chat_id:chatId,text:body});
 const result=await response.json();
 if(album&&result.ok===true){const [a,b]=result.result;if(a?.photo&&b?.video&&a.media_group_id&&a.media_group_id===b.media_group_id&&a.chat?.id===chatId&&b.chat?.id===chatId&&a.caption===body){status="sent";messageId=a.message_id}}
 else if(result.ok===true&&result.result?.chat?.id===chatId&&Number.isSafeInteger(result.result?.message_id)){status="sent";messageId=result.result.message_id;}
 else if(result.ok===false&&response.status>=400&&response.status<500)status="failed";
 }catch{/* Ambiguous delivery: never automatically retry. */}
 const saved=await fetch(db+"?id=eq."+id,{method:"PATCH",headers:{...privileged,Prefer:"return=representation"},body:JSON.stringify({status,telegram_message_id:messageId})});
 if(!saved.ok)return reply({ok:false,status:"unknown",request_key:key,error:"Delivery status not persisted; do not retry with a new key"},503);
 return reply({ok:status==="sent",status,publication:(await saved.json())[0]},status==="sent"?200:502);
 }catch{return reply({error:"Server error; check history before retrying"},500);}
});
