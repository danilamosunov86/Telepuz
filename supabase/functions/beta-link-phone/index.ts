import {createClient} from "npm:@supabase/supabase-js@2.49.4";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Cache-Control":"no-store"};
const reply=(ok:boolean,status=200)=>Response.json({ok},{headers,status});
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin=createClient(Deno.env.get("SUPABASE_URL")!,key,{auth:{persistSession:false,autoRefreshToken:false}});
const enc = new TextEncoder();
async function mac(input:string) {
  const k=await crypto.subtle.importKey("raw",enc.encode(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const bytes=new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(input)));
  return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply(false,405);
 try{
  const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if(!token)return reply(false,401);
  const auth=await admin.auth.getUser(token);
  if(auth.error||!auth.data.user)return reply(false,401);
  const input=await req.json();
  const phone=String(input.phone||"").replace(/^\+/,"");
  const code=String(input.code||"");
  if(!/^[1-9]\d{7,14}$/.test(phone)||!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/.test(code))return reply(false);
  const proof=await mac("tg-code:"+phone+":"+code);
  const result=await admin.rpc("beta_link_number",{who:auth.data.user.id,number_value:phone,proof});
  if(result.error)return reply(false,503);
  return reply(result.data===true);
 }catch{return reply(false,503)}
});