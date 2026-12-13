const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const owner="db28fab9-cb0c-4407-861a-0c1e0b348e59";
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
 let action:string, key:string, body:string, photo:File|null=null;
 if(type.includes("multipart/form-data")){
 const f=await req.formData();action=String(f.get("action")||"publish");key=String(f.get("request_key")||"");body=String(f.get("text")||"");const file=f.get("photo");if(file instanceof File)photo=file;
 }else{const j=await req.json();action=j.action;key=j.request_key;body=j.text;}
 if(action==="history"){const r=await fetch(db+"?select=*&order=created_at.desc&limit=100",{headers:privileged});return r.ok?reply({ok:true,items:await r.json()}):reply({error:"History unavailable"},503);}
 if(action==="announce"){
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
 if(action!=="publish"||typeof key!=="string"||! /^(manual:[0-9a-f-]{36}|release:[0-9]+\.[0-9]+\.[0-9]+)$/.test(key)||typeof body!=="string")return reply({error:"Invalid request"},400);
 if((!photo&&!body.trim())||body.length>(photo?1024:4096)|| (photo&&(photo.size===0||photo.size>10*1024*1024||!["image/jpeg","image/png"].includes(photo.type))))return reply({error:"Invalid text or photo"},400);
 if(photo&&key.startsWith("release:"))return reply({error:"Release must be text"},400);
 const tg=async(method:string,payload:object|FormData)=>await fetch("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",...(payload instanceof FormData?{body:payload}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}),signal:AbortSignal.timeout(20000)});
 const bot=await (await tg("getMe",{})).json();
 if(!bot.ok||bot.result?.username?.toLowerCase()!=="telepuzofficialbot")return reply({error:"Bot identity not verified"},503);
 const member=await (await tg("getChatMember",{chat_id:"@telepuziks",user_id:bot.result.id})).json();
 if(!member.ok||member.result?.status!=="administrator"||!member.result.can_post_messages)return reply({error:"Bot cannot publish"},503);
 const claim=await fetch(db+"?on_conflict=request_key",{method:"POST",headers:{...privileged,Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({request_key:key,body,has_photo:!!photo})});
 if(!claim.ok)return reply({error:"Cannot reserve publication"},503);
 const rows=await claim.json();
 if(!rows.length){const prior=await fetch(db+"?request_key=eq."+encodeURIComponent(key),{headers:privileged});if(!prior.ok)return reply({error:"History unavailable"},503);return reply({ok:false,duplicate:true,publication:(await prior.json())[0]},409);}
 const id=rows[0].id;
 let status="unknown",messageId=null;
 try{
 let response:Response;
 if(photo){const form=new FormData();form.set("chat_id","@telepuziks");form.set("caption",body);form.set("photo",photo,photo.type==="image/png"?"photo.png":"photo.jpg");response=await tg("sendPhoto",form);}
 else response=await tg("sendMessage",{chat_id:"@telepuziks",text:body});
 const result=await response.json();
 if(result.ok===true&&Number.isSafeInteger(result.result?.message_id)){status="sent";messageId=result.result.message_id;}
 else if(result.ok===false&&response.status>=400&&response.status<500)status="failed";
 }catch{/* Ambiguous delivery: never automatically retry. */}
 const saved=await fetch(db+"?id=eq."+id,{method:"PATCH",headers:{...privileged,Prefer:"return=representation"},body:JSON.stringify({status,telegram_message_id:messageId})});
 if(!saved.ok)return reply({ok:false,status:"unknown",request_key:key,error:"Delivery status not persisted; do not retry with a new key"},503);
 return reply({ok:status==="sent",status,publication:(await saved.json())[0]},status==="sent"?200:502);
 }catch{return reply({error:"Server error; check history before retrying"},500);}
});
