(() => {
"use strict";
const M=CareModel, $=s=>document.querySelector(s), app=$("#app");
const E=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const cat=M.categories, entries=Object.entries(cat), dateText=d=>d?.replaceAll("-","/")||"", today=M.today;
let state, raw=null, storageOK=true, warning="", view="home", lastEntryMode=null, toastTimer, selected="L01", category="toilet", editId=null, workDate=today(), reportDate=today(), reportResident="L01", reportType="internal", reviewFilter="all", reviewDate=today(), residentId="L01", batchCategory="activity", batchRows={}, lastBatch=null, batchCommon={}, batchDate=today(), batchTime=M.clock(), batchConfirmed=false;
let capture={values:{},note:"",date:today(),time:M.clock()}, fullNew={values:{},note:"",date:today(),time:M.clock()};
try{raw=localStorage.getItem(M.KEY);state=raw?M.validateState(JSON.parse(raw)):M.seed();}
catch(e){state=M.seed();storageOK=false;warning="本機測試資料讀取失敗，已暫停儲存。請先下載備份，不會覆蓋原始資料。";}
const operator=()=>M.role(state.operator), currentResident=()=>M.resident(state,selected)||state.residents[0], mine=r=>r.staffId===state.operator, dataDate=r=>r.date===workDate;
const status={...M.statusLabel,missing:"尚未登錄"};
const modeInfo=[["quick","bolt","快速紀錄","現場先記重點"],["complete","clipboard","完整紀錄","補齊草稿、送出覆核"],["batch","users","批量紀錄","一次記錄多位長者"]];
function persist(next){
 if(!storageOK){toast(warning,true);return false;}
 try{if(localStorage.getItem(M.KEY)!==raw)throw Error("另一分頁已更新測試資料，請重新整理後再操作。");M.validateState(next);const serialized=JSON.stringify(next);localStorage.setItem(M.KEY,serialized);raw=serialized;state=next;return true;}
 catch(e){toast("未能儲存："+e.message,true);return false;}
}
function toast(message,error=false){const box=$("#toast");box.textContent=message;box.className="toast"+(error?" error":"");box.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,4000);}
const nameOf=id=>M.resident(state,id)?.name||id, dayRecords=(date=workDate)=>state.records.filter(r=>r.date===date);
const sorted=rs=>[...rs].sort((a,b)=>(b.date+" "+b.time).localeCompare(a.date+" "+a.time));
function statusChip(s){return '<span class="chip '+E(s)+'">'+E(status[s]||s)+'</span>';}
const modeIcons={
 bolt:'<path d="M13 2 3.5 13H11l-1 9 10.5-12H13l1-8Z"/>',
 clipboard:'<rect x="4" y="4" width="16" height="18" rx="2"/><rect x="8" y="2" width="8" height="4" rx="1" fill="currentColor" stroke="none"/><path d="M8 10h.01M11 10h5M8 14h.01M11 14h5M8 18h.01M11 18h5"/>',
 users:'<circle cx="9" cy="7" r="3.2"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 4a3.2 3.2 0 0 1 0 6.4M22 20v-2a6 6 0 0 0-4.5-5.8"/>'
};
function icon(key){return '<span class="mode-symbol" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">'+(modeIcons[key]||"")+'</svg></span>';} 
const btn=(label,action,extra="",type="secondary")=>'<button type="button" class="button '+type+'" data-action="'+E(action)+'" '+extra+'>'+E(label)+'</button>';
function route(){const hash=location.hash.slice(1);return ["home","quick","complete","batch","progress","residents","review","reports"].includes(hash)?hash:"home";}
function go(v){if(location.hash==="#"+v){view=v;render();}else location.hash=v;}
const head=(title,subtitle,extra="")=>'<div class="page-heading"><div><h1>'+E(title)+'</h1><p>'+E(subtitle)+'</p></div>'+extra+'</div>';
const panelHead=(title,subtitle="",extra="")=>'<div class="panel-head"><div><h2>'+E(title)+'</h2>'+(subtitle?'<p>'+E(subtitle)+'</p>':"")+'</div>'+extra+'</div>';
function dateField(id,value,label="照護日期"){return '<label class="field"><span>'+E(label)+'</span><input type="date" id="'+id+'" value="'+E(value)+'" max="'+today()+'" required></label>';}
function modes(){return '<div class="mode-grid" aria-label="三種紀錄模式">'+modeInfo.map(([key,symbol,title,content])=>'<button type="button" data-action="mode" data-mode="'+key+'" class="mode-card '+(key==="quick"?"featured":"")+'">'+icon(symbol)+'<strong>'+E(title)+'</strong><p>'+E(content)+'</p><span class="mode-arrow" aria-hidden="true">›</span></button>').join("")+'</div>';}
function homeView(){
 return '<section class="home-portal"><div class="page-heading home-heading"><h1>選擇紀錄方式</h1></div>'+modes()+
 '<div class="home-tools"><a class="home-tool" href="#progress">今日進度 <span aria-hidden="true">›</span></a><details class="home-more"><summary class="home-tool">其他功能 <span aria-hidden="true">⌄</span></summary><div class="home-more-links"><a href="#residents">長者檔案 <span aria-hidden="true">›</span></a><a href="#review">紀錄與覆核 <span aria-hidden="true">›</span></a><a href="#reports">報告與交班 <span aria-hidden="true">›</span></a></div></details></div></section>';
}
function stats(){
 const records=dayRecords(),plans=state.residents.flatMap(r=>M.planStatus(state,r.id,workDate)),checked=plans.filter(p=>p.status==="confirmed").length;
 return '<div class="metrics"><div><strong>'+state.residents.length+'</strong><span>示範長者</span></div><div><strong>'+records.filter(r=>r.status==="draft"||r.status==="returned").length+'</strong><span>待補登草稿</span></div><div><strong>'+records.filter(r=>r.status==="pending").length+'</strong><span>待人工覆核</span></div><div><strong>'+checked+'/'+plans.length+'</strong><span>計畫項目已覆核</span></div></div>';
}
function people(active,disabled=false){return '<div class="people-grid">'+state.residents.map(r=>'<button type="button" class="person-card '+(active===r.id?"selected":"")+'" data-action="person" data-id="'+E(r.id)+'" aria-pressed="'+(active===r.id)+'" '+(disabled?"disabled":"")+'><span class="person-icon" aria-hidden="true"><span></span></span><b>'+E(r.name)+'</b><small>'+E(r.id)+' · '+E(r.group)+'</small></button>').join("")+'</div>';}
function categories(active,disabled=false,batch=false){return '<div class="category-list" aria-label="紀錄類別">'+entries.filter(([,m])=>!batch||m.batch).map(([k,m])=>'<button type="button" data-action="'+(batch?"batchcat":"category")+'" data-key="'+E(k)+'" class="category '+(active===k?"selected":"")+'" aria-pressed="'+(active===k)+'" '+(disabled?"disabled":"")+'>'+E(m.label)+'</button>').join("")+'</div>';}
function fieldHTML(meta,values,prefix,{compact=false}={}){
 return meta.fields.map((f,i)=>{
  const value=values?.[f.key]??"", id=prefix+"-"+f.key;
  const hint=f.required?" <span class=\"required\">*</span>":"";
  if(f.type==="choice"){
   return '<fieldset class="field choice-field"><legend>'+E(f.label)+hint+'</legend><div class="choices">'+f.options.map(o=>'<button type="button" class="choice '+(String(value)===o?"selected":"")+'" data-action="choice" data-prefix="'+E(prefix)+'" data-key="'+E(f.key)+'" data-value="'+E(o)+'" aria-pressed="'+(String(value)===o)+'">'+E(o)+'</button>').join("")+'</div></fieldset>';
  }
  const presets=f.key==="amount"&&meta.quick?'<div class="choices preset-choices">'+meta.quick.map(n=>'<button type="button" class="choice '+(String(value)===String(n)?"selected":"")+'" data-action="number-preset" data-prefix="'+E(prefix)+'" data-key="'+f.key+'" data-value="'+n+'">'+n+' mL</button>').join("")+'</div>':"";
  return '<label class="field" for="'+id+'"><span>'+E(f.label)+hint+'</span><input id="'+id+'" data-field="'+E(f.key)+'" data-prefix="'+E(prefix)+'" type="'+(f.type==="number"?"number":"text")+'" '+(f.type==="number"?'min="'+f.min+'" '+(f.max!==null?'max="'+f.max+'" ':"")+'step="any" inputmode="decimal"':'maxlength="240"')+' value="'+E(value)+'" placeholder="'+E(f.placeholder||"實際觀察值")+'"></label>'+presets;
 }).join("");
}
function timeFields(d,t,prefix,lockDate=false){return '<div class="field-grid two"><label class="field"><span>實際照護日期</span><input type="date" data-prefix="'+prefix+'" data-prop="date" value="'+E(d)+'" max="'+today()+'" '+(lockDate?'disabled':"")+' required></label><label class="field"><span>實際照護時間</span><input type="time" data-prefix="'+prefix+'" data-prop="time" value="'+E(t)+'" required></label></div>';}
function noteField(value,prefix,placeholder="輸入需要補充的資訊"){return '<label class="field"><span>補充備註（選填）</span><textarea data-prefix="'+prefix+'" data-prop="note" rows="2" maxlength="500" placeholder="'+E(placeholder)+'">'+E(value)+'</textarea></label>';}
function contextNotice(r){return r.notice?'<div class="notice"><b>照護注意事項</b> · '+E(r.notice)+'</div>':"";}
function newCapture(){return {values:{},note:"",date:workDate,time:workDate===today()?M.clock():""};}
function quickForm(){
 if(!operator().create)return '<section class="panel empty">目前示範身分沒有新增照護紀錄權限。請切換至照服員或護理人員。</section>';
 const r=currentResident();
 return '<section class="panel entry-panel">'+panelHead("快速照護紀錄","",'<span class="light-tag">先記重點，再補齊</span>')+
 '<div class="entry-body"><div class="field"><span>選擇長者（虛構展示資料）</span>'+people(r.id)+'</div>'+contextNotice(r)+
 '<div class="field"><span>紀錄類別</span>'+categories(category)+'</div>'+
 '<div class="entry-fields" id="quickFields">'+fieldHTML(cat[category],capture.values,"quick")+'</div>'+timeFields(capture.date,capture.time,"quick")+noteField(capture.note,"quick")+
 (category==="safety"||category==="medication"?'<p class="notice warning">請記錄實際觀察。需即時通報的情形，仍依機構流程處理；系統不會做醫療判斷。</p>':"")+
 '<div class="button-row">'+btn("暫存紀錄","quickSave","","primary")+btn("暫存並接續下一位","quickNext")+'</div><small class="helper">暫存的資料會出現在完整紀錄模式；尚未送覆核前不算正式確認。</small></div></section>';
}
function progress(){
 return '<section class="panel progress-panel">'+panelHead("今日長者紀錄進度","依個別照護計畫比對；尚未登錄不代表照護未完成。")+
 '<div class="progress-list">'+state.residents.map(r=>{
 const plan=M.planStatus(state,r.id,workDate),done=plan.filter(p=>p.status==="confirmed").length;
 return '<article class="progress-row"><div class="progress-person"><span class="avatar">'+E(r.name[0])+'</span><div><b>'+E(r.name)+'</b><small>'+E(r.id)+' · '+E(r.group)+'</small></div><strong>'+done+'/'+plan.length+'</strong></div><div class="plan-chips">'+plan.map(p=>'<span class="chip '+p.status+'">'+E(cat[p.category].label)+' · '+E(status[p.status])+'</span>').join("")+'</div></article>';
 }).join("")+'</div></section>';
}
const workDateControl=()=>'<div class="date-control">'+dateField("workDate",workDate,"工作日期")+'</div>';
const backHome=()=>'<a class="back-home" href="#home"><span aria-hidden="true">‹</span> 返回首頁</a>';
function recordView(active){
 const info=modeInfo.find(([key])=>key===active);
 return backHome()+head(info[2],info[3],workDateControl())+(active==="quick"?quickForm():active==="complete"?completeForm():batchForm());
}
function progressView(){
 return backHome()+head("今日進度","確認各長者的紀錄與覆核狀態。",workDateControl())+stats()+progress();
}
function drafts(){return sorted(state.records.filter(r=>mine(r)&&["draft","returned"].includes(r.status)));}
function recordCard(r,{action="",extra=""}={}){
 const staff=M.role(r.staffId);
 return '<article class="record-card"><div class="record-top"><div><b>'+E(nameOf(r.residentId))+'</b> <small>'+E(r.residentId)+' · '+dateText(r.date)+' '+E(r.time)+'</small></div>'+statusChip(r.status)+'</div><div class="record-main"><b>'+E(cat[r.category].label)+'</b><p>'+E(M.describe(r))+'</p></div>'+(r.reviewNote?'<div class="notice warning">覆核備註：'+E(r.reviewNote)+'</div>':"")+(r.history?.length?'<details class="record-history"><summary>查看原始紀錄及處理歷程（'+r.history.length+'）</summary>'+r.history.map(h=>'<div><b>'+E(h.action)+' · '+E(M.role(h.by)?.name||h.by)+'</b><small>'+E(h.at)+'</small>'+(h.before?'<p>原內容：'+E(M.describe({...r,values:h.before.values,note:h.before.note}))+'｜原時間：'+E(h.before.time)+'</p>':h.note?'<p>'+E(h.note)+'</p>':'')+'</div>').join("")+'</details>':'')+'<div class="record-bottom"><small>紀錄者：'+E(staff?.name||"未記錄")+(r.reviewer?' · 覆核者：'+E(M.role(r.reviewer)?.name):"")+'</small>'+action+extra+'</div></article>';
}
function completeForm(){
 if(!operator().create)return '<section class="panel empty">僅照服員或護理人員可補登。請切換示範身分，或前往紀錄與覆核。</section>';
 const list=drafts(),editing=editId?list.find(r=>r.id===editId):null, r=editing?M.resident(state,editing.residentId):currentResident(), kind=editing?editing.category:category, form=fullNew;
 const selectedForm=editing?'<div class="notice">正在補登 '+E(r.name+'｜'+editing.date+' '+editing.time)+'，原始草稿與修改歷程會保留。</div>':"";
 return '<div class="complete-layout"><section class="panel draft-list">'+panelHead("待補登清單","自己的未送出草稿與退回紀錄",'<span class="count">'+list.length+' 筆</span>')+
 (list.length?list.map(d=>'<button class="draft-item '+(editId===d.id?"selected":"")+'" type="button" data-action="edit" data-id="'+E(d.id)+'"><span><b>'+E(nameOf(d.residentId))+' · '+E(cat[d.category].label)+'</b><small>'+dateText(d.date)+' '+E(d.time)+' · '+E(M.describe(d))+'</small></span>'+statusChip(d.status)+'</button>').join(""):'<p class="empty">目前沒有待補登草稿。</p>')+btn("新增完整紀錄","newFull","",'secondary')+'</section>'+
 '<section class="panel entry-panel">'+panelHead(editing?"補充完整紀錄":"新增完整紀錄",editing?"核對實際日期、時間與照護內容，再送出覆核。":"可直接完整輸入，不一定先建立快速草稿。")+
 '<div class="entry-body">'+selectedForm+'<div class="field"><span>長者</span>'+people(r.id,!!editing)+'</div>'+contextNotice(r)+'<div class="field"><span>紀錄類別</span>'+categories(kind,!!editing)+'</div><div class="entry-fields">'+fieldHTML(cat[kind],form.values,"full")+'</div>'+
 timeFields(form.date,form.time,"full",!!editing)+noteField(form.note,"full")+
 '<div class="button-row">'+btn("儲存草稿","fullSave")+btn("確認並送覆核","fullSend","","primary")+'</div><small class="helper">送出後由有權限的示範角色人工確認；若有缺漏，會保留草稿並提示修正。</small></div></section></div>';
}
const batchBase=()=>({category:batchCategory,date:batchDate,time:batchTime,values:batchCommon});
function batchSelection(){return state.residents.filter(r=>batchRows[r.id]?.selected);}
function batchForm(){
 if(!operator().create)return '<section class="panel empty">僅照服員或護理人員可使用批量登錄。</section>';
 const meta=cat[batchCategory],list=batchSelection();
 return '<section class="panel entry-panel">'+panelHead("批量照護紀錄","填入共同事項、逐人確認，再調整例外。",'<span class="count">已選 '+list.length+' 位</span>')+
 '<div class="entry-body"><div class="field"><span>共同紀錄類型</span>'+categories(batchCategory,false,true)+'</div><div class="batch-common"><h3>共同資料</h3>'+timeFields(batchDate,batchTime,"batch")+fieldHTML(meta,batchCommon,"batch")+'</div>'+
 '<div class="field"><div class="section-line"><span>逐一選擇已確認的長者</span>'+btn("逐位確認後全選","batchAll")+btn("取消全選","batchClear")+'</div><div class="batch-people">'+state.residents.map(r=>{
 const row=batchRows[r.id]||{},active=!!row.selected;
 return '<article class="batch-row '+(active?"selected":"")+'"><label class="check-person"><input type="checkbox" data-batch-person="'+E(r.id)+'" '+(active?"checked":"")+'><span class="avatar">'+E(r.name[0])+'</span><span><b>'+E(r.name)+'</b><small>'+E(r.id)+' · '+E(r.group)+'</small></span></label>'+
 (active?'<details class="exceptions" '+(row.open?"open":"")+'><summary>個別差異／備註</summary><p class="helper">留空使用共同資料；只有實際不同的欄位才修改。</p><label class="field"><span>不同時間（選填）</span><input type="time" data-prefix="row:'+E(r.id)+'" data-prop="time" value="'+E(row.time||"")+'"></label>'+meta.fields.map(f=>'<label class="field"><span>'+E(f.label)+'（個別）</span>'+(f.type==="choice"?'<select data-prefix="row:'+E(r.id)+'" data-field="'+f.key+'"><option value="">沿用共同資料</option>'+f.options.map(o=>'<option value="'+E(o)+'" '+(row.values?.[f.key]===o?"selected":"")+'>'+E(o)+'</option>').join("")+'</select>':'<input data-prefix="row:'+E(r.id)+'" data-field="'+f.key+'" type="'+(f.type==="number"?"number":"text")+'" value="'+E(row.values?.[f.key]||"")+'" placeholder="沿用共同資料">')+'</label>').join("")+noteField(row.note||"","row:"+r.id,"需要補充的個別情形")+'</details>':"")+'</article>';
 }).join("")+'</div></div>'+
 '<div class="notice">未勾選者不會建立紀錄；共同數值必須是已逐人確認的實際觀察，不可推測。</div>'+
 '<div class="button-row">'+btn("預覽待送紀錄","batchPreview","","primary")+'</div>'+
 (lastBatch?'<section class="batch-preview"><h3>核對 '+lastBatch.rows.length+' 筆個別紀錄</h3>'+lastBatch.rows.map(row=>recordCard({...row,id:"preview",date:batchDate,time:row.time||batchTime,category:batchCategory,staffId:state.operator,status:"pending",values:{...batchCommon,...row.values}})).join("")+'<label class="confirm-check"><input type="checkbox" id="batchConfirmed" '+(batchConfirmed?"checked":"")+'><span>已逐位核對長者、實際時間及照護情形。</span></label><div class="button-row">'+btn("保存為草稿","batchDraft",(batchConfirmed?"":"disabled"))+btn("確認並送覆核","batchCommit",(batchConfirmed?"":"disabled"),"primary")+'</div></section>':"")+
 '</div></section>';
}
function residentView(){
 const r=M.resident(state,residentId)||state.residents[0],editable=operator().manage;
 return head("長者檔案","依每位長者的照護需求設定個人化每日計畫。")+'<div class="complete-layout"><section class="panel draft-list">'+panelHead("長者清單",state.residents.length+" 位")+
 state.residents.map(p=>'<button class="draft-item '+(p.id===r.id?"selected":"")+'" data-action="residentProfile" data-id="'+E(p.id)+'"><span><b>'+E(p.name)+'</b><small>'+E(p.id)+' · '+E(p.group)+' · 座位 '+E(p.seat)+'</small></span><span>›</span></button>').join("")+
 '</section><section class="panel entry-panel">'+panelHead(r.name,r.id+" · "+r.group+" · 座位 "+r.seat)+
 '<div class="entry-body"><div class="notice">'+E(r.notice)+'</div><h3>個別每日照護計畫</h3><div class="plan-editor">'+entries.map(([k,m])=>'<label class="plan-option"><input type="checkbox" data-plan="'+k+'" '+(r.plan.includes(k)?"checked":"")+' '+(!editable?"disabled":"")+'><span>'+E(m.label)+'</span></label>').join("")+'</div>'+
 (editable?btn("儲存每日照護計畫","savePlan","","primary"):'<small class="helper">切換行政／主管身分可調整計畫。</small>')+
 '<h3>近期照護紀錄</h3>'+sorted(state.records.filter(x=>x.residentId===r.id)).slice(0,6).map(x=>recordCard(x)).join("")+'</div></section></div>';
}
function reviewView(){
 const records=sorted(state.records.filter(r=>r.date===reviewDate&&(reviewFilter==="all"||r.status===reviewFilter)));
 const list=records.map(r=>{
 const can=r.status==="pending"&&M.canReview(state.operator,r.category);
 const actions=can?btn("退回補正","returnRecord",'data-id="'+E(r.id)+'"')+btn("人工確認","confirmRecord",'data-id="'+E(r.id)+'"',"primary"):mine(r)&&["draft","returned"].includes(r.status)?btn("進入補登","toEdit",'data-id="'+E(r.id)+'"'):"";
 return recordCard(r,{action:actions});
 }).join("");
 return head("紀錄與覆核","逐筆查閱實際紀錄、來源、狀態及負責人。")+'<div class="filter-row">'+dateField("reviewDate",reviewDate)+
 '<label class="field"><span>紀錄狀態</span><select id="reviewFilter">'+[["all","全部"],["draft","草稿"],["pending","待覆核"],["returned","退回補正"],["confirmed","已覆核"]].map(([v,l])=>'<option value="'+v+'" '+(v===reviewFilter?"selected":"")+'>'+l+'</option>').join("")+'</select></label><div class="notice">目前：'+E(operator().role)+'。護理人員覆核生命徵象、用藥及異常事件；行政／主管覆核日常紀錄。</div></div>'+
 '<section class="panel record-list">'+panelHead("紀錄清單",records.length+" 筆")+ (list||'<p class="empty">這個日期沒有符合條件的紀錄。</p>')+'</section>';
}
function reportLines(){
 const records=sorted(state.records.filter(r=>r.date===reportDate&&(reportResident==="all"||r.residentId===reportResident))).reverse();
 if(reportType==="family"){
  if(reportResident==="all")return ["請先選擇一位長者。"];
  const r=M.resident(state,reportResident),data=M.familySummary(state,reportResident,reportDate);
  return [r.name+"的家屬您好：","以下是 "+reportDate+" 已覆核的生活紀錄。",...data.lines,...(!data.lines.length?["目前沒有可整理的已覆核生活紀錄。"]:[]),"此草稿需人工核對與補充，未列出的資料不代表無異常。"];
 }
 const pending=records.filter(r=>r.status!=="confirmed"),verified=records.filter(r=>r.status==="confirmed");
 const residents=reportResident==="all"?state.residents:[M.resident(state,reportResident)];
 const missing=residents.flatMap(r=>M.planStatus(state,r.id,reportDate).filter(p=>p.status==="missing").map(p=>r.name+"｜"+cat[p.category].label));
 return [reportDate+"｜"+(reportResident==="all"?"中心":nameOf(reportResident))+"照護摘要（工作草稿）","已覆核 "+verified.length+" 筆；待處理 "+pending.length+" 筆。","【優先待處理】",...pending.map(r=>r.time+" "+nameOf(r.residentId)+" "+status[r.status]+"｜"+cat[r.category].label+"："+M.describe(r)),...(!pending.length?["無待處理紀錄。"]:[]),"【已覆核紀錄】",...verified.map(r=>r.time+" "+nameOf(r.residentId)+"｜"+cat[r.category].label+"："+M.describe(r)),...(!verified.length?["尚無已覆核紀錄。"]:[]),"【計畫尚未登錄】",...(missing.length?missing:["目前無尚未登錄的計畫類別。"]),"尚未登錄不等於未照護；請由人員確認實際狀況及交班內容。"];
}
function reportsView(){
 const lines=reportLines();
 return head("報告與交班","同一份照護資料，依不同用途整理摘要。")+
 '<section class="panel report-controls"><div class="filter-row">'+dateField("reportDate",reportDate)+'<label class="field"><span>選擇長者</span><select id="reportResident"><option value="all" '+(reportResident==="all"?"selected":"")+'>全部長者</option>'+state.residents.map(r=>'<option value="'+E(r.id)+'" '+(r.id===reportResident?"selected":"")+'>'+E(r.id+"｜"+r.name)+'</option>').join("")+'</select></label></div><div class="category-list"><button data-action="reportType" data-key="internal" class="category '+(reportType==="internal"?"selected":"")+'">機構日報／交班摘要</button><button data-action="reportType" data-key="family" class="category '+(reportType==="family"?"selected":"")+'">家屬聯絡簿草稿</button></div></section>'+
 '<section class="panel report-paper">'+panelHead(reportType==="family"?"家屬聯絡簿草稿":"機構照護摘要","規則式整理展示，尚未串接生成式 AI，不會自行補造未記錄的事實。",'<span class="light-tag">待人工核對</span>')+
 '<div class="report-text">'+lines.map(line=>line.startsWith("【")?'<h3>'+E(line)+'</h3>':'<p>'+E(line)+'</p>').join("")+'</div>'+
 (reportType==="family"&&reportResident!=="all"?'<div class="notice">內部提醒：尚有 '+M.familySummary(state,reportResident,reportDate).pending+' 筆待處理、'+M.familySummary(state,reportResident,reportDate).missing+' 項計畫尚未登錄。請確認後才提供家屬。</div>':"")+
 '<div class="button-row">'+btn("複製摘要","copyReport")+btn("下載文字檔","downloadReport","","primary")+'</div></section>';
}
function render(){
 view=route(); const active=view;
 if(["quick","complete","batch"].includes(active))lastEntryMode=active;
 const focused=["home","quick","complete","batch","progress"].includes(active);
 const page=active==="home"?homeView():active==="progress"?progressView():["quick","complete","batch"].includes(active)?recordView(active):active==="residents"?residentView():active==="review"?reviewView():reportsView();
 app.classList.toggle("home-page",active==="home");
 $(".topbar").classList.toggle("focused-header",focused);
 app.innerHTML=(warning?'<p class="notice warning">'+E(warning)+'</p>':"")+page;
 document.querySelectorAll("[data-nav]").forEach(a=>{const on=a.dataset.nav===(focused?"home":active);a.classList.toggle("active",on);if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 $("#operator").innerHTML=M.staff.map(s=>'<option value="'+E(s.id)+'" '+(s.id===state.operator?"selected":"")+'>'+E(s.name+"｜"+s.role)+'</option>').join("");
 $("#operatorAvatar").textContent=operator().name[0];
}
function selectForm(prefix){if(prefix==="quick")return capture;if(prefix==="full")return fullNew;if(prefix==="batch")return {values:batchCommon};if(prefix.startsWith("row:"))return batchRows[prefix.slice(4)];return null;}
function refreshChoices(button){const parent=button.closest(".choices");parent?.querySelectorAll("button").forEach(b=>{const on=b.dataset.value===button.dataset.value?button.classList.contains("selected"):false;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));});}
function invalidateBatch(){if(lastBatch){lastBatch=null;batchConfirmed=false;const p=$(".batch-preview");p?.remove();}}
function captureInput(el){
 const prefix=el.dataset.prefix;if(!prefix)return;
 const form=selectForm(prefix);if(!form)return;
 if(el.dataset.field){
  if(prefix.startsWith("row:")){form.values||={};if(el.value==="")delete form.values[el.dataset.field];else form.values[el.dataset.field]=el.value;}
  else form.values[el.dataset.field]=el.value;
 }else if(el.dataset.prop){
  const key=el.dataset.prop;
  if(prefix==="batch"){if(key==="date")batchDate=el.value;if(key==="time")batchTime=el.value;}
  else form[key]=el.value;
 }
 if(prefix==="batch"||prefix.startsWith("row:"))invalidateBatch();
}
function resetEntry(){capture=newCapture();fullNew=newCapture();editId=null;}
function choosePerson(id){if(!M.resident(state,id)||editId&&view==="complete")return;const form=view==="complete"?fullNew:capture;if(Object.values(form.values).some(M.known)||M.known(form.note)){if(!confirm("目前尚未暫存的內容將清空，確定切換長者？"))return;}
 selected=id;if(view==="complete")fullNew=newCapture();else capture=newCapture();render();}
function chooseCategory(key){if(!cat[key]||editId&&view==="complete")return;const form=view==="complete"?fullNew:capture;if(key===category)return;if(Object.values(form.values).some(M.known)||M.known(form.note)){if(!confirm("切換類別會清除尚未暫存的內容，確定切換？"))return;}
 category=key;const reset={values:{},note:"",date:form.date,time:form.time};if(view==="complete")fullNew=reset;else capture=reset;render();}
function saveCurrent(send,next=false){
 const isFull=view==="complete",form=isFull?fullNew:capture,base={...form,residentId:selected,category,...(isFull&&editId?{id:editId}:{})};
 if(isFull&&editId){const old=state.records.find(r=>r.id===editId);if(old){base.residentId=old.residentId;base.category=old.category;base.date=old.date;}}
 try{
  const updated=M.saveRecord(state,base,state.operator,{send});
  if(!persist(updated))return;
  const savedName=nameOf(base.residentId);editId=null;capture=newCapture();fullNew=newCapture();
  if(next){let i=state.residents.findIndex(r=>r.id===selected);selected=state.residents[(i+1)%state.residents.length].id;}
  render();toast(send?"已送出待人工覆核。":"已暫存 "+savedName+" 的紀錄"+(next?"，已接續下一位。":"。"));
 }catch(e){toast(e.message,true);}
}
function editRecord(id){const r=state.records.find(x=>x.id===id);if(!r||!mine(r)||!["draft","returned"].includes(r.status)){toast("這筆紀錄不可由目前身分補登。",true);return;}
 editId=id;selected=r.residentId;category=r.category;fullNew={values:{...r.values},note:r.note,date:r.date,time:r.time};go("complete");}
function batchData(){return batchSelection().map(r=>({residentId:r.id,values:{...batchRows[r.id].values},time:batchRows[r.id].time||"",note:batchRows[r.id].note||""}));}
function previewBatch(){
 const rows=batchData(),common=batchBase();
 try{M.batchSave(state,common,rows,state.operator,{send:true});lastBatch={rows,common};batchConfirmed=false;render();setTimeout(()=>$(".batch-preview")?.scrollIntoView({behavior:"smooth",block:"start"}),0);}
 catch(e){toast(e.message,true);}
}
function saveBatch(send){
 if(!lastBatch||!batchConfirmed){toast("請先預覽並逐位核對。",true);return;}
 try{if(persist(M.batchSave(state,batchBase(),batchData(),state.operator,{send}))){const count=batchSelection().length;batchRows={};batchCommon={};lastBatch=null;batchConfirmed=false;batchTime=M.clock();render();toast("已保存 "+count+" 筆個別紀錄"+(send?"，待人工覆核。":"草稿。"));}}
 catch(e){toast(e.message,true);}
}
function reviewAction(id,decision){
 const r=state.records.find(x=>x.id===id);if(!r||!M.canReview(state.operator,r.category))return toast("目前身分無法覆核。",true);
 const dialog=$("#confirmDialog"),content=$("#confirmContent");
 content.innerHTML='<div class="dialog-head"><h2>'+(decision==="confirm"?"確認照護紀錄":"退回補正")+'</h2><p>'+E(nameOf(r.residentId)+"｜"+cat[r.category].label+"｜"+r.date+" "+r.time)+'</p></div><p>'+E(M.describe(r))+'</p><label class="field"><span>'+(decision==="return"?"補正原因（必填）":"覆核備註（選填）")+'</span><textarea id="reviewNote" rows="3" maxlength="500"></textarea></label><div class="button-row">'+btn("取消","closeDialog")+btn(decision==="confirm"?"確認已人工核對":"送出退回","commitReview",'data-id="'+E(id)+'" data-decision="'+decision+'"',"primary")+'</div>';dialog.showModal();
}
function download(text,name,type="text/plain;charset=utf-8"){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-action]");if(!b||b.disabled)return;
 const a=b.dataset.action,id=b.dataset.id,key=b.dataset.key,prefix=b.dataset.prefix;
 if(a==="mode"){if(b.dataset.mode===view)return;if(b.dataset.mode==="complete"&&!editId&&lastEntryMode!=="complete")fullNew=newCapture();go(b.dataset.mode);return;}
 if(a==="person")return choosePerson(id);
 if(a==="category")return chooseCategory(key);
 if(a==="choice"||a==="number-preset"){
  const f=selectForm(prefix);if(!f)return;
  const value=b.dataset.value;if(a==="choice"&&f.values[key]===value){delete f.values[key];b.classList.remove("selected");}else{f.values[key]=value;b.classList.add("selected");}
  refreshChoices(b);const input=document.getElementById(prefix+"-"+key);if(input)input.value=f.values[key]||"";
  if(prefix==="batch"||prefix.startsWith("row:"))invalidateBatch();return;
 }
 if(a==="quickSave"||a==="quickNext")return saveCurrent(false,a==="quickNext");
 if(a==="fullSave"||a==="fullSend")return saveCurrent(a==="fullSend");
 if(a==="edit"||a==="toEdit")return editRecord(id);
 if(a==="newFull"){editId=null;fullNew=newCapture();render();return;}
 if(a==="batchcat"){if(key!==batchCategory){if((Object.values(batchCommon).some(M.known)||batchSelection().length)&&!confirm("切換批量類型會清除未保存內容，確定切換？"))return;batchCategory=key;batchCommon={};batchRows={};lastBatch=null;batchConfirmed=false;render();}return;}
 if(a==="batchAll"){if(!confirm("請確認已逐一觀察所有長者，才可全選。未完成者須取消勾選。"))return;state.residents.forEach(r=>batchRows[r.id]={...(batchRows[r.id]||{}),selected:true,values:batchRows[r.id]?.values||{}});lastBatch=null;batchConfirmed=false;render();return;}
 if(a==="batchClear"){batchRows={};lastBatch=null;batchConfirmed=false;render();return;}
 if(a==="batchPreview")return previewBatch();
 if(a==="batchCommit"||a==="batchDraft")return saveBatch(a==="batchCommit");
 if(a==="residentProfile"){residentId=id;render();return;}
 if(a==="savePlan"){if(!operator().manage)return;const plan=[...document.querySelectorAll("[data-plan]:checked")].map(x=>x.dataset.plan);if(!plan.length)return toast("請至少設定一項照護計畫。",true);if(persist({...state,residents:state.residents.map(r=>r.id===residentId?{...r,plan}:r)})){render();toast("已儲存個別照護計畫。");}return;}
 if(a==="returnRecord"||a==="confirmRecord")return reviewAction(id,a==="returnRecord"?"return":"confirm");
 if(a==="closeDialog")return $("#confirmDialog").close();
 if(a==="commitReview"){try{if(persist(M.review(state,id,state.operator,b.dataset.decision,$("#reviewNote").value))){$("#confirmDialog").close();render();toast("覆核結果已儲存。");}}catch(err){toast(err.message,true);}return;}
 if(a==="reportType"){reportType=key;if(key==="family"&&reportResident==="all")reportResident=state.residents[0].id;render();return;}
 if(a==="copyReport"){try{await navigator.clipboard.writeText(reportLines().join("\n"));toast("已複製摘要草稿。");}catch{toast("無法使用剪貼簿，可下載文字檔。",true);}return;}
 if(a==="downloadReport")return download(reportLines().join("\n"),"CARE-FLOW_"+reportDate+"_"+reportType+".txt");
});
app.addEventListener("input",e=>{if(e.target.dataset.prefix)captureInput(e.target);});
app.addEventListener("change",e=>{
 const el=e.target;
 if(el.dataset.prefix)captureInput(el);
 if(el.dataset.batchPerson){const id=el.dataset.batchPerson;batchRows[id]={...(batchRows[id]||{}),selected:el.checked,values:batchRows[id]?.values||{}};lastBatch=null;batchConfirmed=false;render();}
 if(el.id==="batchConfirmed"){batchConfirmed=el.checked;document.querySelectorAll('[data-action="batchDraft"],[data-action="batchCommit"]').forEach(x=>x.disabled=!batchConfirmed);}
 if(el.id==="workDate"&&M.validDate(el.value)&&el.value<=today()){const unsaved=[capture,fullNew].some(f=>Object.values(f.values).some(M.known)||M.known(f.note))||Object.values(batchCommon).some(M.known)||batchSelection().length;if(unsaved&&!confirm("切換工作日期會清除未暫存的輸入，確定切換？")){el.value=workDate;return;}workDate=el.value;resetEntry();batchRows={};batchCommon={};batchDate=workDate;batchTime=workDate===today()?M.clock():"";lastBatch=null;batchConfirmed=false;render();}
 if(el.id==="reviewDate"&&M.validDate(el.value)){reviewDate=el.value;render();}
 if(el.id==="reviewFilter"){reviewFilter=el.value;render();}
 if(el.id==="reportDate"&&M.validDate(el.value)){reportDate=el.value;render();}
 if(el.id==="reportResident"){reportResident=el.value;render();}
});
$("#operator").addEventListener("change",e=>{if(!M.role(e.target.value))return;if(e.target.value===state.operator)return;const unsaved=[capture,fullNew].some(f=>Object.values(f.values).some(M.known)||M.known(f.note))||Object.values(batchCommon).some(M.known)||batchSelection().length;if(unsaved&&!confirm("切換示範身分會清除尚未暫存的輸入，確定切換？")){e.target.value=state.operator;return;}if(persist({...state,operator:e.target.value})){resetEntry();batchRows={};batchCommon={};lastBatch=null;render();toast("已切換示範身分。");}});
$("#exportBackup").onclick=()=>download(JSON.stringify({exportedAt:new Date().toISOString(),data:state},null,2),"CARE-FLOW-3MODE-backup.json","application/json");
window.addEventListener("hashchange",()=>{render();window.scrollTo({top:0,behavior:"instant"});});
render();
})();
