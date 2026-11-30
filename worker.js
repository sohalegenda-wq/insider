const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,PUT,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8",...cors}});
const now=()=>new Date().toISOString();
const slug=s=>String(s||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9а-яё]+/gi,"-").replace(/^-|-$/g,"").slice(0,90)||crypto.randomUUID();
async function hash(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function sign(s,env){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.BOT_TOKEN+":"+env.ADMIN_ID),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const b=await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(s));return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function isAdmin(req,env){const c=req.headers.get("Cookie")||"",m=c.match(/ftcl_admin=([^;]+)/);if(!m)return false;const [payload,sig]=m[1].split(".");if(!payload||!sig||!env.BOT_TOKEN||!env.ADMIN_ID)return false;try{const raw=atob(payload.replace(/-/g,"+").replace(/_/g,"/"));const p=JSON.parse(raw);return p.id===String(env.ADMIN_ID)&&p.exp>Date.now()&&await sign(payload,env)===sig}catch{return false}}
const tg=async(env,method,body)=>{const r=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/"+method,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});const j=await r.json();if(!j.ok)throw Error(j.description||"Telegram API error");return j.result};
async function setting(db,key){const r=await db.prepare("SELECT value FROM settings WHERE key=?").bind(key).first();return r?.value||""}
async function sendPost(env,post){const channel=await setting(env.DB,"channel_id");const chat=channel||env.ADMIN_ID;const text="<b>"+esc(post.title)+"</b>\n\n"+esc(post.excerpt||post.body.slice(0,700))+"\n\n<i>FTCL INSIDER · Football beyond the pitch.</i>";const opts={chat_id:chat,caption:text,parse_mode:"HTML"};if(post.image_url)await tg(env,"sendPhoto",{...opts,photo:post.image_url});else await tg(env,"sendMessage",{chat_id:chat,text,parse_mode:"HTML",disable_web_page_preview:true})}
function esc(s){return String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
async function reply(env,chat_id,text,extra={}){return tg(env,"sendMessage",{chat_id,text,parse_mode:"HTML",...extra})}
async function handleUpdate(env,u){const m=u.message||u.edited_message;if(!m?.text)return;const chat=m.chat.id,from=m.from?.id,text=m.text.trim();if(text==="/start"){await reply(env,chat,"<b>FTCL INSIDER</b>\nFootball beyond the pitch.\n\n/news — последние публикации\n/ranking — Power Ranking\n/transfers — трансферы\n/matchday — матчи\n/submit — предложить новость\n/admin — вход в редакцию");return}
if(text==="/news"){const rows=await env.DB.prepare("SELECT title,excerpt,slug FROM posts WHERE status='published' ORDER BY published_at DESC LIMIT 5").all();await reply(env,chat,rows.results.length?rows.results.map((p,i)=>(i+1)+". <b>"+esc(p.title)+"</b>\n"+esc(p.excerpt||"") ).join("\n\n"):"Публикаций пока нет.");return}
if(text==="/ranking"){const r=await env.DB.prepare("SELECT position,club,points FROM rankings ORDER BY position LIMIT 10").all();await reply(env,chat,r.results.length?r.results.map(x=>x.position+". "+esc(x.club)+" — "+x.points+" очк.").join("\n"):"Рейтинг пока не заполнен.");return}
if(text==="/transfers"){const r=await env.DB.prepare("SELECT title,excerpt FROM posts WHERE status='published' AND category='transfers' ORDER BY published_at DESC LIMIT 5").all();await reply(env,chat,r.results.length?r.results.map(x=>"• <b>"+esc(x.title)+"</b>\n"+esc(x.excerpt||"")).join("\n\n"):"Трансферных материалов пока нет.");return}
if(text==="/matchday"){const r=await env.DB.prepare("SELECT home,away,score,starts_at,status FROM matches ORDER BY starts_at DESC LIMIT 8").all();await reply(env,chat,r.results.length?r.results.map(x=>"⚽ "+esc(x.home)+" — "+esc(x.away)+(x.score?" · "+esc(x.score):"")+"\n"+esc(x.starts_at||"Дата уточняется")+" · "+esc(x.status||"Запланирован")).join("\n\n"):"Матчи пока не добавлены.");return}
if(text==="/submit"){await env.DB.prepare("INSERT INTO submissions(user_id,username,body,status,created_at) VALUES(?,?,?,'new',?)").bind(String(from),m.from.username||"", "Ожидает текст предложения следующим сообщением",now()).run();await reply(env,chat,"Отправьте следующим сообщением текст новости или инсайда. Редакция рассмотрит заявку.");await env.DB.prepare("UPDATE submissions SET body='Ожидает сообщение' WHERE user_id=? AND status='new'").bind(String(from)).run();return}
if(text==="/admin"){if(String(from)!==String(env.ADMIN_ID)){await reply(env,chat,"Доступ запрещён.");return}const code=String(Math.floor(100000+Math.random()*900000));await env.DB.prepare("INSERT OR REPLACE INTO admin_codes(id,code_hash,expires_at) VALUES(1,?,?)").bind(await hash(code),Date.now()+300000).run();await reply(env,chat,"Код входа в панель (действует 5 минут): <code>"+code+"</code>\nОткройте /admin на сайте.");return}
const waiting=await env.DB.prepare("SELECT id FROM submissions WHERE user_id=? AND status='new' AND body='Ожидает сообщение' ORDER BY id DESC LIMIT 1").bind(String(from)).first();if(waiting){await env.DB.prepare("UPDATE submissions SET body=?,status='submitted' WHERE id=?").bind(text,waiting.id).run();await reply(env,chat,"Заявка отправлена редакции. Спасибо.");if(String(env.ADMIN_ID)!==String(chat))await reply(env,env.ADMIN_ID,"Новая заявка от @"+esc(m.from.username||"пользователь")+":\n"+esc(text));}
}
async function webhookSecret(env){return await hash(env.BOT_TOKEN+":ftcl-insider-webhook")}
async function ensureWebhook(env,origin){
  if(!env.BOT_TOKEN||!env.DB)return;
  const target=origin+"/telegram/webhook";
  if(await setting(env.DB,"telegram_webhook_url")===target)return;
  await tg(env,"setWebhook",{url:target,secret_token:await webhookSecret(env),allowed_updates:["message"]});
  await env.DB.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES('telegram_webhook_url',?)").bind(target).run();
  console.log("Telegram webhook configured:",target);
}
async function receiveWebhook(req,env){
  if(req.method!=="POST")return new Response("Method not allowed",{status:405});
  const supplied=req.headers.get("X-Telegram-Bot-Api-Secret-Token")||"";
  if(!supplied||supplied!==await webhookSecret(env))return new Response("Forbidden",{status:403});
  let update;
  try{update=await req.json()}catch{return new Response("Bad Request",{status:400})}
  if(!update||!Number.isInteger(update.update_id))return new Response("Bad Request",{status:400});
  const old=await env.DB.prepare("SELECT status FROM telegram_updates WHERE update_id=?").bind(update.update_id).first();
  if(old?.status==="done")return new Response("OK");
  await env.DB.prepare("INSERT OR IGNORE INTO telegram_updates(update_id,status,received_at) VALUES(?,'processing',?)").bind(update.update_id,now()).run();
  try{
    await handleUpdate(env,update);
    await env.DB.prepare("UPDATE telegram_updates SET status='done',processed_at=? WHERE update_id=?").bind(now(),update.update_id).run();
    return new Response("OK");
  }catch(e){
    console.error("webhook update failed",update.update_id,e);
    await env.DB.prepare("UPDATE telegram_updates SET status='error' WHERE update_id=?").bind(update.update_id).run();
    return new Response("Internal Server Error",{status:500});
  }
}
async function api(req,env,url){const db=env.DB,p=url.pathname,method=req.method;if(!db)return json({error:"D1 binding DB is missing"},503);
if(p==="/api/health")return json({ok:true,service:"FTCL INSIDER",time:now()});
if(p==="/api/login"&&method==="POST"){const {code}=await req.json();const row=await db.prepare("SELECT code_hash,expires_at FROM admin_codes WHERE id=1").first();if(!row||row.expires_at<Date.now()||await hash(String(code||""))!==row.code_hash)return json({error:"Неверный или просроченный код"},401);await db.prepare("DELETE FROM admin_codes WHERE id=1").run();const payload=btoa(JSON.stringify({id:String(env.ADMIN_ID),exp:Date.now()+86400000})).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");const sig=await sign(payload,env);return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json","set-cookie":"ftcl_admin="+payload+"."+sig+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400",...cors}})}
if(p==="/api/logout")return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json","set-cookie":"ftcl_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0",...cors}});
const admin=await isAdmin(req,env);
if(p.startsWith("/api/admin/")&&!admin)return json({error:"Unauthorized"},401);
if(p==="/api/admin/posts"&&method==="GET"){const r=await db.prepare("SELECT * FROM posts ORDER BY created_at DESC").all();return json(r.results)}
if(p==="/api/admin/posts"&&(method==="POST"||method==="PUT")){const x=await req.json();if(!x.title||!x.body)return json({error:"Заголовок и текст обязательны"},400);const id=x.id||crypto.randomUUID(),s=x.slug||slug(x.title),status=x.status==="published"?"published":"draft";await db.prepare("INSERT INTO posts(id,title,slug,excerpt,body,category,image_url,status,created_at,published_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,slug=excluded.slug,excerpt=excluded.excerpt,body=excluded.body,category=excluded.category,image_url=excluded.image_url,status=excluded.status,published_at=CASE WHEN excluded.status='published' THEN COALESCE(posts.published_at,excluded.published_at) ELSE posts.published_at END").bind(id,x.title,s,x.excerpt||"",x.body,x.category||"news",x.image_url||"",status,now(),status==="published"?now():null).run();if(x.send_telegram&&status==="published")await sendPost(env,{...x,body:x.body});await db.prepare("INSERT INTO admin_actions(action,entity,entity_id,created_at) VALUES(?,?,?,?)").bind(x.id?"update_post":"create_post","post",id,now()).run();return json({ok:true,id})}
if(p.startsWith("/api/admin/posts/")&&method==="DELETE"){const id=decodeURIComponent(p.split("/").pop());await db.prepare("DELETE FROM posts WHERE id=?").bind(id).run();return json({ok:true})}
if(p==="/api/admin/ranking"&&method==="POST"){const x=await req.json();await db.prepare("INSERT INTO rankings(position,club,points,updated_at) VALUES(?,?,?,?) ON CONFLICT(position) DO UPDATE SET club=excluded.club,points=excluded.points,updated_at=excluded.updated_at").bind(Number(x.position),x.club,Number(x.points||0),now()).run();return json({ok:true})}
if(p==="/api/admin/settings"&&method==="POST"){const x=await req.json();await db.prepare("INSERT INTO settings(key,value) VALUES('channel_id',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(x.channel_id||"")).run();return json({ok:true})}
if(p==="/api/admin/submissions")return json((await db.prepare("SELECT * FROM submissions ORDER BY created_at DESC LIMIT 100").all()).results);
if(p==="/api/posts"){const r=await db.prepare("SELECT id,title,slug,excerpt,body,category,image_url,published_at FROM posts WHERE status='published' ORDER BY published_at DESC LIMIT 50").all();return json(r.results)}
if(p==="/api/post"){const r=await db.prepare("SELECT * FROM posts WHERE slug=? AND status='published'").bind(url.searchParams.get("slug")).first();return r?json(r):json({error:"Not found"},404)}
if(p==="/api/ranking")return json((await db.prepare("SELECT position,club,points FROM rankings ORDER BY position").all()).results);
if(p==="/api/players")return json((await db.prepare("SELECT * FROM players ORDER BY name").all()).results);
if(p==="/api/clubs")return json((await db.prepare("SELECT * FROM clubs ORDER BY name").all()).results);
if(p==="/api/matches")return json((await db.prepare("SELECT * FROM matches ORDER BY starts_at DESC LIMIT 30").all()).results);
if(p==="/api/transfers")return json((await db.prepare("SELECT * FROM posts WHERE category='transfers' AND status='published' ORDER BY published_at DESC").all()).results);
return json({error:"Not found"},404)}
export default {async fetch(req,env){const url=new URL(req.url);if(url.pathname==="/telegram/webhook")return receiveWebhook(req,env);if(req.method==="OPTIONS")return new Response(null,{headers:cors});try{await ensureWebhook(env,url.origin)}catch(e){console.error("webhook setup failed",e)}if(url.pathname.startsWith("/api/")){try{return await api(req,env,url)}catch(e){console.error(e);return json({error:e.message||"Internal error"},500)}}return env.ASSETS.fetch(req)}};