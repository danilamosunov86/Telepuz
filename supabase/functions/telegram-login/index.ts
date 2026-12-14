// Deploy with verify_jwt=false. Telegram callbacks require the webhook secret.
// Set the Telegram webhook to /functions/v1/telegram-login with secret_token
// from webhookSecret() and allowed_updates ["message"]. Rotate on key changes.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const bot = Deno.env.get("TELEGRAM_BOT_TOKEN");
const base = Deno.env.get("SUPABASE_URL")!;
const endpoint = base + "/functions/v1/telegram-login";
const headers = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Cache-Control":"no-store"};
const json = (body:object,status=200) => Response.json(body,{status,headers});
async function tg(method:string,body:object={}){
  const res=await fetch("https://api.telegram.org/bot"+bot+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
  const data=await res.json();
  if(!data.ok)throw Error("Telegram unavailable");
  return data.result;
}
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(base,key,{auth:{persistSession:false,autoRefreshToken:false}});
const enc = new TextEncoder();
async function mac(input:string) {
  const k=await crypto.subtle.importKey("raw",enc.encode(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const bytes=new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(input)));
  return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
}
const webhookSecret=()=>mac("telepuz-telegram-webhook-v1:"+bot);
const digest=(phone:string,code:string)=>mac("tg-code:"+phone+":"+code);
const validPhone=(p:string)=>/^[1-9]\d{7,14}$/.test(p);
const alphabet="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
async function handleMessage(m:any){
  const id=m?.from?.id;
  if(!Number.isSafeInteger(id)||id<=0||m.from.is_bot||m.chat?.type!=="private"||m.chat.id!==id||
    !Number.isInteger(m.date)||Math.abs(Date.now()/1000-m.date)>90||m.forward_origin||m.via_bot)return;
  const send=(text:string,reply_markup:object={remove_keyboard:true})=>tg("sendMessage",{chat_id:id,text,reply_markup,protect_content:true,parse_mode:"HTML"});
  if(/^\/start(?:@\w+)?(?: |$)/.test(m.text||"")){
    await send("Вход в Telepuz. Нажмите кнопку ниже, чтобы передать свой номер боту и получить одноразовый код. Вводите код только в Telepuz. Если вы не запрашивали вход, ничего не нажимайте.",
      {keyboard:[[{text:"Поделиться своим номером",request_contact:true}]],resize_keyboard:true,one_time_keyboard:true});
    return;
  }
  if(!m.contact)return;
  const phone=String(m.contact.phone_number).replace(/^\+/,"");
  if(m.contact.user_id!==id||!validPhone(phone)){
    await send("Нужен ваш собственный контакт. Нажмите /start и используйте кнопку под сообщением.");return;
  }
  const code=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>alphabet[b%32]).join("");
  const hash=await digest(phone,code);
  const {data,error}=await admin.rpc("tg_issue",{p_id:id,p_digest:hash,p_msg:m.message_id});
  if(error)throw error;
  if(!data){await send("Код уже запрашивали. Через минуту нажмите /start для нового кода.");return}
  await send("Код входа в Telepuz\n<code>"+code+"</code>\n\nДействует 5 минут. Введите его вместе с номером в Telepuz. Никому не передавайте код, даже поддержке.");
}
async function issueLogin(alias:string){
  const auth=admin.auth.admin;
  const email="tg-"+alias+"@telegram.telepuz.invalid";
  const created=await auth.createUser({email,email_confirm:true,app_metadata:{telepuz_tg:alias}});
  if(created.error && !["email_exists","user_already_exists"].includes(created.error.code||"") && created.error.status!==422)throw Error("create");
  const link=await auth.generateLink({type:"magiclink",email});
  if(link.error||link.data.user?.app_metadata?.telepuz_tg!==alias||link.data.user?.email!==email||!link.data.properties?.hashed_token)throw Error("identity");
  return link.data.properties.hashed_token;
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers});
  if(req.method!=="POST")return json({error:"method"},405);
  try{
    const received=req.headers.get("x-telegram-bot-api-secret-token");
    if(received!==null){
      if(received!==await webhookSecret())return json({error:"denied"},403);
      await handleMessage((await req.json()).message);
      return json({ok:true});
    }
    const body=await req.json();
    if(body.action!=="verify")return json({error:"invalid"},400);
    const phone=String(body.phone||"").replace(/^\+/,"");
    const code=String(body.code||"");
    if(!validPhone(phone)||!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/.test(code))return json({error:"invalid"});
    const {data,error}=await admin.rpc("tg_consume",{p_digest:await digest(phone,code)});
    if(error)throw error;
    if(!data)return json({error:"invalid"});
    return json({token_hash:await issueLogin(data)});
  }catch{return json({error:"unavailable"},503)}
});
