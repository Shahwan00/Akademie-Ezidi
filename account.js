/* Supabase account and private student dictionary */
(function(){
 const URL="https://wbqaxcubbwtcilxcmaot.supabase.co";
 const KEY="sb_publishable_qeWHcGGmNaXfy_GzPOY2QQ_kXhh96MV";
 const db=window.supabase.createClient(URL,KEY);
 let user=null,admin=false,editing=null,editingUserId=null;
 const el=id=>document.getElementById(id);
 const err=e=>e&&e.message?e.message:"حدث خطأ. حاول مرة أخرى.";
 function message(id,text,bad){el(id).textContent=text||"";el(id).style.color=bad?"#ff7b72":"#58a6ff";}
 window.openAccountSection=function(){
  if(typeof switchSection==="function")switchSection("account-section");
  document.querySelectorAll(".bottom-nav .nav-item").forEach(x=>x.classList.remove("active"));
  el("nav-account").classList.add("active");refresh();
 };
 async function refresh(){const r=await db.auth.getSession();await render(r.data&&r.data.session?r.data.session.user:null);if(r.error)message("account-auth-message",err(r.error),true);}
 async function render(u){
  user=u;el("account-auth").hidden=!!u;el("account-workspace").hidden=!u;if(!u)return;
  el("account-user-label").textContent="تم تسجيل الدخول: "+u.email;
  // تحقق من صلاحية المدير عبر دالة آمنة بدلاً من قراءة جدول user_roles مباشرة
  const r=await db.rpc("is_admin");
  admin=!r.error&&r.data===true;el("admin-words-panel").hidden=!admin;
  await loadMine();if(admin)await loadAll();
 }
 el("account-auth-form").addEventListener("submit",async e=>{
  e.preventDefault();const r=await db.auth.signInWithPassword({email:el("account-email").value.trim(),password:el("account-password").value});
  if(r.error)return message("account-auth-message",err(r.error),true);message("account-auth-message","تم تسجيل الدخول.");await render(r.data.user);
 });
 el("account-signup-btn").addEventListener("click",async()=>{
  const email=el("account-email").value.trim(),password=el("account-password").value;
  if(!email||password.length<6)return message("account-auth-message","أدخل البريد وكلمة مرور من 6 أحرف على الأقل.",true);
  const r=await db.auth.signUp({email,password});if(r.error)return message("account-auth-message",err(r.error),true);
  if(r.data.session){message("account-auth-message","تم إنشاء الحساب.");await render(r.data.user);}
  else message("account-auth-message","تم إنشاء الحساب. افحص بريدك لتأكيده، ثم سجّل الدخول.");
 });
 el("account-logout-btn").addEventListener("click",async()=>{const r=await db.auth.signOut();if(r.error)return message("personal-word-message",err(r.error),true);admin=false;await render(null);});
 el("refresh-personal-words").addEventListener("click",loadMine);
 el("personal-word-form").addEventListener("submit",async e=>{
  e.preventDefault();if(!user)return message("personal-word-message","سجّل الدخول أولاً.",true);
  const row={user_id:editing?editingUserId:user.id,word:el("personal-word").value.trim(),meaning:el("personal-meaning").value.trim(),pronunciation:el("personal-pronunciation").value.trim()||null,notes:el("personal-notes").value.trim()||null,updated_at:new Date().toISOString()};
  if(!row.word||!row.meaning)return message("personal-word-message","الكلمة والمعنى مطلوبان.",true);
  const r=editing?await db.from("personal_words").update(row).eq("id",editing):await db.from("personal_words").insert(row);
  if(r.error)return message("personal-word-message",err(r.error),true);
  el("personal-word-form").reset();editing=null;editingUserId=null;el("personal-word-form").querySelector('button[type="submit"]').textContent="حفظ الكلمة";
  message("personal-word-message","تم حفظ الكلمة بنجاح. ستجدها في قسم «كلماتي المحفوظة» أسفل النموذج.");await loadMine();if(admin)await loadAll();el("personal-words-list").scrollIntoView({behavior:"smooth",block:"start"});
 });
 function card(w,all){
  const c=document.createElement("article");c.className="personal-word-item";
  const t=document.createElement("strong");t.textContent=w.word;c.append(t);
  const m=document.createElement("p");m.textContent="المعنى: "+w.meaning;c.append(m);
  if(w.pronunciation){const p=document.createElement("p");p.textContent="النطق: "+w.pronunciation;c.append(p);}
  if(w.notes){const n=document.createElement("p");n.textContent="ملاحظات: "+w.notes;c.append(n);}
  if(all){const o=document.createElement("small");o.textContent="معرّف الطالب: "+w.user_id;c.append(o);}
  const actions=document.createElement("div");actions.className="personal-word-actions";
  if(!all||admin){
   const edit=document.createElement("button");edit.textContent="تعديل";edit.onclick=()=>{
    editing=w.id;editingUserId=w.user_id;el("personal-word").value=w.word;el("personal-meaning").value=w.meaning;el("personal-pronunciation").value=w.pronunciation||"";el("personal-notes").value=w.notes||"";
    el("personal-word-form").querySelector('button[type="submit"]').textContent="حفظ التعديلات";el("personal-word").focus();
   };
   const del=document.createElement("button");del.textContent="حذف";del.className="delete-word";del.onclick=async()=>{
    if(!confirm("هل تريد حذف هذه الكلمة؟"))return;const r=await db.from("personal_words").delete().eq("id",w.id);
    if(r.error)return alert(err(r.error));await loadMine();if(admin)await loadAll();
   };actions.append(edit,del);c.append(actions);
  }
  return c;
 }
 function removeExactDuplicates(rows){
  const seen=new Set();
  return rows.filter(w=>{
   // إخفاء النسخ المتطابقة فقط، مع إبقاء الكلمات المتشابهة ذات المعاني أو الملاحظات المختلفة
   // في لوحة المدير: اعتبر الكلمة مكررة إذا تطابقت بياناتها حتى لو أضافها طلاب مختلفون.
   // لا نحذف أي سجل من قاعدة البيانات؛ هذا التغيير للعرض فقط.
   const key=JSON.stringify([
    String(w.word||"").trim().normalize("NFC"),
    String(w.meaning||"").trim().normalize("NFC"),
    String(w.pronunciation||"").trim().normalize("NFC"),
    String(w.notes||"").trim().normalize("NFC")
   ]);
   if(seen.has(key))return false;
   seen.add(key);return true;
  });
 }
 async function loadMine(){
  const list=el("personal-words-list"),count=el("personal-words-count");list.replaceChildren();count.textContent="جارٍ تحميل كلماتك...";
  let r=await db.from("personal_words").select("id,user_id,word,meaning,pronunciation,notes,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if(r.error){
   r=await db.from("personal_words").select("id,user_id,word,meaning,pronunciation,notes").eq("user_id",user.id);
  }
  if(r.error){count.textContent="تعذّر تحميل الكلمات";list.textContent="خطأ في عرض الكلمات: "+err(r.error);return;}
  count.textContent="عدد الكلمات المحفوظة: "+r.data.length;
  if(!r.data.length){list.textContent="لا توجد كلمات محفوظة حتى الآن. أضف كلمة من نموذج الإضافة أعلاه.";return;}
  r.data.forEach(w=>list.append(card(w,false)));
 }
 async function loadAll(){
  const list=el("admin-words-list");list.replaceChildren();
  const r=await db.from("personal_words").select("id,user_id,word,meaning,pronunciation,notes,created_at").order("created_at",{ascending:false});
  if(r.error){list.textContent=err(r.error);return;}
  const uniqueRows=removeExactDuplicates(r.data);
  if(!uniqueRows.length){list.textContent="لم يضف الطلاب كلمات حتى الآن.";return;}
  uniqueRows.forEach(w=>list.append(card(w,true)));
 }
 db.auth.onAuthStateChange((_event,session)=>{render(session?session.user:null);});
 document.addEventListener("DOMContentLoaded",refresh);
})();