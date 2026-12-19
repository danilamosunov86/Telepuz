import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import {generateRegistrationOptions,generateAuthenticationOptions,verifyRegistrationResponse,verifyAuthenticationResponse} from "npm:@simplewebauthn/server@13.2.2";
const api=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const rpID="danilamosunov86.github.io",origin="https://"+rpID;
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Cache-Control":"no-store"};
const reply=(obj:unknown,status=200)=>Response.json(obj,{status,headers});
const enc=new TextEncoder(),chars="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
async function codeOK(secret:string,code:string){
 if(!secret||!/^\d{6}$/.test(code))return false;
 const bits=[...secret].map(x=>chars.indexOf(x).toString(2).padStart(5,"0")).join("");
 const bytes=Uint8Array.from(bits.match(/.{8}/g)!,x=>parseInt(x,2));
 const key=await crypto.subtle.importKey("raw",bytes,{name:"HMAC",hash:"SHA-1"},false,["sign"]);
 for(const diff of [0,-1,1]){
 const buf=new ArrayBuffer(8);new DataView(buf).setUint32(4,Math.floor(Date.now()/30000)+diff);
 const hash=new Uint8Array(await crypto.subtle.sign("HMAC",key,buf));
 const n=(new DataView(hash.buffer).getUint32(hash[19]&15)&0x7fffffff)%1000000;
 if(n===Number(code))return true
 }return false
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({},405);
 try{
 const jwt=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];if(!jwt)return reply({auth:true},401);
 const auth=await api.auth.getUser(jwt);if(!auth.data.user||auth.error)return reply({auth:true},401);
 const u=auth.data.user.id,part=jwt.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");
 const s=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part),x=>x.charCodeAt(0)))).session_id;
 if(!s)return reply({auth:true},401);
 const {cmd,args={}}=await req.json();
 if(typeof cmd!=="string"||!args||Array.isArray(args)||typeof args!=="object"||["security_info","challenge","bio_set"].includes(cmd))return reply({},400);
 const device=(req.headers.get("user-agent")||"Браузер").slice(0,100);
 async function rpc(op:string,data:object={}){
  const {data:result,error}=await api.rpc("winter_season19",{u,s,cmd:op,a:{...data,device}});
  if(error)throw new Error(error.code==="P0001"?error.message:"Не удалось выполнить действие");
  return result
 }
 const a={...args};for(const field of ["secret","key","validOtp","validChallenge","challenge"])delete a[field];
 if(["otp_start","otp_on","otp_off","unlock","register_key","use_key","save_key"].includes(cmd)){
  const info=await rpc("security_info");if(info.denied||info.revoked)return reply(info);
  if(!info.verified&&!["use_key","unlock"].includes(cmd))return reply({locked:true});
  if(cmd==="otp_start"){
   if(info.otp)return reply({error:"Второй фактор уже включён"});
   const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>chars[b%32]).join("");
   await rpc(cmd,{secret});return reply({secret})
  }
  if(cmd==="register_key"||cmd==="use_key"){
   if(!info.pin)return reply({error:"Установите резервный PIN"});
   if(cmd==="use_key"&&!info.passkey)return reply({error:"Нет ключа"});
   const options=cmd==="register_key"?await generateRegistrationOptions({rpName:"Telepuz Winter",rpID,userName:"Winter "+u.slice(0,8),userID:enc.encode("winter_season19:"+u),attestationType:"none",authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required"}}):await generateAuthenticationOptions({rpID,userVerification:"required",allowCredentials:[{id:info.passkey.id}]});
   await rpc("challenge",{challenge:options.challenge});return reply({options})
  }
  const opts={expectedOrigin:origin,expectedRPID:rpID,expectedChallenge:info.challenge,requireUserVerification:true};
  if(cmd==="save_key"){
   if(!info.challenge)throw Error();
   const v=await verifyRegistrationResponse({...opts,response:a.response});if(!v.verified||!v.registrationInfo)throw Error();
   const key=v.registrationInfo.credential;
   return reply(await rpc("bio_set",{validChallenge:info.challenge,key:{id:key.id,publicKey:Array.from(key.publicKey),counter:key.counter}}))
  }
  if(cmd==="unlock"&&a.response&&info.passkey&&info.challenge&&a.response.id===info.passkey.id){
   const v=await verifyAuthenticationResponse({...opts,response:a.response,credential:{...info.passkey,publicKey:Uint8Array.from(info.passkey.publicKey)}});
   if(v.verified)a.validChallenge=info.challenge
  }
  const secret=cmd==="otp_on"?info.temp:info.otp;
  if(await codeOK(secret,String(a.code||"")))a.validOtp=secret;
 }
 return reply(await rpc(cmd,a))
 }catch(e){return reply({error:e instanceof Error&&/^[А-ЯЁ]/.test(e.message)?e.message:"Не удалось подтвердить действие. Попробуйте ещё раз."})}
});