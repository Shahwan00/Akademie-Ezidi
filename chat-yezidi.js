(function(){
const SUPABASE_URL="https://wbqaxcubbwtcilxcmaot.supabase.co";
const SUPABASE_KEY="sb_publishable_qeWHcGGmNaXfy_GzPOY2QQ_kXhh96MV";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);let user=null,busy=false,conversation=[];
const YEZIDI=/[\u{10E80}-\u{10EBF}]/u;
const ALLOWED=/^[\u{10E80}-\u{10EBF}\s\p{P}\p{N}]+$/u;
function isYezidiOnly(s){return YEZIDI.test(s)&&ALLOWED.test(s.trim());}
function status(id,msg,error=false){$(id).textContent=msg;$(id).style.color=error?"#ff7b72":"#8fbce8";}
function show(id,on){$(id).hidden=!on;}
function addBubble(role,content){if(role==="user"||role==="assistant")conversation.push({role,content});const d=document.createElement("div");d.className="bubble "+role;const label=document.createElement("span");label.className="role";label.textContent=role==="user"?"أنت":"Chat Yezidi";const body=document.createElement("div");body.textContent=content;d.append(label,body);$("messages").append(d);$("messages").scrollTop=$("messages").scrollHeight;}
async function boot(){const {data,error}=await db.auth.getSession();if(error)status("login-status",error.message,true);await setUser(data.session?.user||null);}
async function setUser(u){user=u;show("login-panel",!u);show("chat-panel",!!u);show("dictionary-panel",!!u);if(!u)return;$("whoami").textContent=u.email;await loadHistory();await loadDictionary();await loadKnowledge();}
$("login-form").addEventListener("submit",async e=>{e.preventDefault();const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)return status("login-status",error.message,true);await setUser(data.user);});
$("logout").addEventListener("click",async()=>{await db.auth.signOut();$("messages").replaceChildren();await setUser(null);});
db.auth.onAuthStateChange((_event,session)=>{setUser(session?.user||null);});
async function saveMessage(role,content){const {error}=await db.from("yezidi_chat_messages").insert({user_id:user.id,role,content});if(error)throw error;}
async function loadHistory(){const box=$("messages");box.replaceChildren();conversation=[];const {data,error}=await db.from("yezidi_chat_messages").select("role,content,created_at").eq("user_id",user.id).order("created_at",{ascending:true}).limit(150);if(error){status("chat-status","المحادثة تعمل، لكن تعذّر تحميل سجل الرسائل: "+error.message,true);return;}for(const m of data)addBubble(m.role,m.content);}
async function loadDictionary(){const box=$("dictionary-list");box.replaceChildren();const {data,error}=await db.from("yezidi_dictionary").select("id,yezidi_word,meaning_yezidi").order("created_at",{ascending:false}).limit(300);if(error){box.textContent="خطأ في تحميل القاموس: "+error.message;return;}for(const w of data){const d=document.createElement("div");d.className="dictionary-item";const a=document.createElement("strong");a.textContent=w.yezidi_word;const b=document.createElement("p");b.textContent=w.meaning_yezidi;d.append(a,b);box.append(d);}if(!data.length)box.textContent="القاموس فارغ حالياً. أضف أول كلمة أعلاه.";}
let knowledgeEntries=[];
async function loadKnowledge(){
  try{
    const response=await fetch("./chat-knowledge.json?updated="+Date.now(),{cache:"no-store"});
    if(!response.ok)throw new Error("تعذّر فتح ملف المعرفة.");
    const file=await response.json();
    knowledgeEntries=Array.isArray(file.entries)?file.entries:[];
    return true;
  }catch(error){knowledgeEntries=[];status("chat-status","تعذّر تحميل ملف الإجابات: "+error.message,true);return false;}
}
function normalizeText(value){
  return String(value||"").toLocaleLowerCase().normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670]/g,"")
    .replace(/[؟?!.,،؛:()\[\]{}"']/g," ")
    .replace(/\s+/g," ").trim();
}
function answerFromFile(question){
  const q=normalizeText(question);
  if(!q)return null;
  let best=null,bestScore=0;
  for(const entry of knowledgeEntries){
    const questions=Array.isArray(entry.questions)?entry.questions:[];
    const keywords=Array.isArray(entry.keywords)?entry.keywords:[];
    let score=0;
    for(const phrase of questions){
      const p=normalizeText(phrase);
      if(!p)continue;
      if(q===p){score=Math.max(score,100);continue;}
      if(q.includes(p)||p.includes(q)){score=Math.max(score,60);continue;}
      const words=p.split(" ").filter(w=>w.length>1);
      const matched=words.filter(w=>q.includes(w)).length;
      if(words.length)score=Math.max(score,40*matched/words.length);
    }
    for(const word of keywords){
      const k=normalizeText(word);
      if(k.length>1&&q.includes(k))score+=12;
    }
    if(score>bestScore){bestScore=score;best=entry;}
  }
  return bestScore>=12&&best&&typeof best.answer==="string"&&best.answer.trim()?best.answer.trim():null;
}
$("chat-form").addEventListener("submit",async e=>{
 e.preventDefault();if(busy)return;const q=$("question").value.trim();
 if(!q)return;
 busy=true;const btn=$("chat-form").querySelector("button");btn.disabled=true;$("question").value="";addBubble("user",q);
 try{
   if(!knowledgeEntries.length)await loadKnowledge();
   const answer=answerFromFile(q)||"لا توجد إجابة محفوظة لهذا السؤال في ملف المعرفة. أضف السؤال وإجابته إلى ملف chat-knowledge.json.";
   addBubble("assistant",answer);
   try{await saveMessage("user",q);await saveMessage("assistant",answer);status("chat-status","تمت الإجابة من ملف المعرفة فقط، وحُفظت المحادثة.");}
   catch(saveError){status("chat-status","تمت الإجابة من الملف، لكن تعذّر حفظ سجل المحادثة: "+saveError.message,true);}
 }catch(err){status("chat-status","تعذّر قراءة ملف المعرفة: "+err.message,true);}
 finally{busy=false;btn.disabled=false;$("question").focus();}
});
$("word-form").addEventListener("submit",async e=>{e.preventDefault();const word=$("new-word").value.trim(),meaning=$("new-meaning").value.trim();if(!isYezidiOnly(word)||!isYezidiOnly(meaning))return status("word-status","اكتب الكلمة والشرح بالخط الإيزيدي فقط.",true);const {error}=await db.from("yezidi_dictionary").insert({yezidi_word:word,meaning_yezidi:meaning,created_by:user.id});if(error)return status("word-status",error.message,true);$("word-form").reset();status("word-status","تم حفظ الكلمة في القاموس المشترك لجميع الطلاب.");await loadDictionary();});
document.addEventListener("DOMContentLoaded",boot);
})();