import {createClient} from "npm:@supabase/supabase-js@2.49.4";
const owner="db28fab9-cb0c-4407-861a-0c1e0b348e59";
const api=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Cache-Control":"no-store"};
const reply=(body:object,status=200)=>Response.json(body,{status,headers});
async function tg(method:string,body:object={}){
 const r=await fetch("https://api.telegram.org/bot"+Deno.env.get("TELEGRAM_BOT_TOKEN")+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const obj=await r.json();
 if(!obj.ok&&r.status>=400&&r.status<500&&obj.ok===false)return null;
 if(!r.ok||obj.ok!==true)throw Error();
 return obj.result;
}
async function db(op:string,p:object={}){
 const r=await api.rpc("treasury_op",{actor:owner,op,p});
 if(r.error)throw Error();
 return r.data
}
async function catalog(){
 const raw=await tg("getAvailableGifts");
 const gifts=(raw?.gifts||[]).filter((g:any)=>g.remaining_count!==0&&g.personal_remaining_count!==0&&g.star_count>0).map((g:any)=>({sku:"gift:"+g.id,title:(g.sticker?.emoji||"🎁")+" · "+g.id.slice(-6),price:g.star_count}));
 for(const [months,price] of [[3,1000],[6,1500],[12,2500]])gifts.push({sku:"premium:"+months,title:"Telegram Premium · "+months+" мес.",price});
 return gifts;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({},405);
 try{
 const jwt=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!jwt)return reply({},401);
 const auth=await api.auth.getUser(jwt);
 if(auth.error||auth.data?.user?.id!==owner)return reply({},403);
 const profile=await api.from("profiles").select("admin,banned").eq("id",owner).single();
 if(!profile.data?.admin||profile.data.banned!==false)return reply({},403);
 const a=await req.json();
 if(!["report","lookup","send"].includes(a.action))return reply({},400);
 const bot=await tg("getMe");
 if(bot?.username?.toLowerCase()!=="telepuzofficialbot")throw Error();
 if(a.action==="report"){
  const [report,balance,items]=await Promise.all([db("report"),tg("getMyStarBalance").catch(()=>null),catalog().catch(()=>[])]);
  return reply({...report,balance:balance?balance.amount+(balance.nanostar_amount||0)/1e9:null,items})
 }
 if(!Number.isSafeInteger(a.recipient)||a.recipient<=0)return reply({issue:"Укажите числовой Telegram ID."});
 const chat=await tg("getChat",{chat_id:a.recipient});
 if(!chat||chat.type!=="private"||chat.id!==a.recipient)return reply({issue:"Личный чат не найден. Попросите получателя написать /id боту."});
 const label=[chat.first_name,chat.last_name,chat.username?"@"+chat.username:""].filter(Boolean).join(" ").replace(/[\u202a-\u202e\u2066-\u2069]/g,"");
 if(a.action==="lookup")return reply({label});
 if(!label||a.label!==label||typeof a.id!=="string"||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(a.id))return reply({issue:"Проверьте получателя заново."});
 const [items,balance]=await Promise.all([catalog(),tg("getMyStarBalance")]);
 const item=items.find((x:any)=>x.sku===a.sku&&x.price===a.price);
 if(!item)return reply({issue:"Цена или наличие изменились. Обновите список."});
 if(!balance||balance.amount<item.price)return reply({issue:"Недостаточно доступных Stars."});
 if(!await db("reserve",{id:a.id,recipient:a.recipient,label,...item}))return reply({issue:"Повтор заблокирован. Сверьте журнал выдачи."});
 let state="unknown";
 try{
  const result=item.sku.startsWith("premium:")?await tg("giftPremiumSubscription",{user_id:a.recipient,month_count:Number(item.sku.split(":")[1]),star_count:item.price}):await tg("sendGift",{user_id:a.recipient,gift_id:item.sku.slice(5),pay_for_upgrade:false});
  state=result===true?"sent":result===null?"failed":"unknown"
 }catch{}
 await db("finish",{id:a.id,state});
 return reply({state})
 }catch{return reply({error:"unavailable"},503)}
});