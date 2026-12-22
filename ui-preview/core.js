/* Pure data model. No clinical inference, no network. */
(function(root,factory){const model=factory();if(typeof module==="object"&&module.exports)module.exports=model;else root.CareModel=model;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const TZ="Asia/Taipei", VERSION=1, KEY="care-flow-workbench-preview-v1";
const staff=[
 {id:"S01",name:"王小安",role:"照服員",create:true},
 {id:"S02",name:"陳小美",role:"照服員",create:true},
 {id:"N01",name:"林怡君",role:"護理人員",create:true,reviewClinical:true},
 {id:"A01",name:"李明哲",role:"行政／主管",manage:true,reviewGeneral:true}
];
const field=(key,label,options,required=false)=>({key,label,type:"choice",options,required});
const num=(key,label,min=0,max=null,required=false)=>({key,label,type:"number",min,max,required});
const txt=(key,label,required=false,placeholder="")=>({key,label,type:"text",required,placeholder});
const categories={
 toilet:{label:"排泄",icon:"排",description:"如廁、排便與尿布",fields:[field("event","照護情形",["排尿","排便正常","排便異常","更換尿布","失禁處理","其他"],true),field("appearance","補充觀察",["淡黃","深色","成形","稀便","未觀察"])],clinical:false},
 water:{label:"飲水",icon:"水",description:"實際飲水量",fields:[num("amount","飲水量（mL）",0,10000,true)],quick:[100,150,200,250,300],clinical:false,batch:true},
 meal:{label:"進食",icon:"餐",description:"餐別、攝取比例、吞嚥",fields:[field("meal","餐別",["早餐","午餐","下午點心","其他"],true),field("intake","攝取比例",["全部","3/4","1/2","1/4","未進食"],true),field("swallow","吞嚥觀察",["未見嗆咳","有嗆咳","未觀察"])],clinical:false,batch:true},
 activity:{label:"活動",icon:"動",description:"團體／個別參與",fields:[field("activity","活動項目",["健康操","認知訓練","手作","唱歌","散步","其他"],true),field("participation","參與情形",["主動參與","引導下參與","部分參與","未參與"],true),num("duration","參與時間（分鐘）",0,1440),field("emotion","情緒觀察",["愉悅","平穩","低落","焦躁","未觀察"])],clinical:false,batch:true},
 safety:{label:"異常事件",icon:"!",description:"異常、皮膚與安全",fields:[field("event","事件／觀察項目",["情緒異常","拒食","皮膚紅腫","步態不穩","跌倒／差點跌倒","其他"],true),txt("action","已採取處理／通報情形",true,"實際處理，不填推測")],clinical:true},
 vital:{label:"生命徵象",icon:"測",description:"血壓、脈搏、體溫、血氧",fields:[num("systolic","收縮壓（mmHg）",0,400),num("diastolic","舒張壓（mmHg）",0,400),num("pulse","脈搏（次／分）",0,300),num("temperature","體溫（°C）",20,50),num("oxygen","血氧（%）",0,100),num("glucose","血糖（mg/dL）",0,2000)],clinical:true},
 medication:{label:"用藥觀察",icon:"藥",description:"實際配合及回報",fields:[field("status","配合情況",["已配合","拒服","漏服","待護理確認"],true),txt("name","藥名（依已知資料）"),txt("reaction","觀察／反應")],clinical:true},
 sleep:{label:"休息",icon:"眠",description:"午休與精神狀況",fields:[field("rest","休息情形",["有休息","未休息","中途醒來"],true),num("duration","休息時間（分鐘）",0,1440),field("quality","觀察",["安穩","不安","未觀察"])],clinical:false,batch:true},
 attendance:{label:"出席接送",icon:"到",description:"入托簽到／離托簽退",fields:[field("event","實際接送",["入托簽到","離托簽退"],true),field("transport","方式",["交通車","家屬接送","其他"])],clinical:false,batch:true}
};
const defaultPlans=["attendance","vital","water","toilet","meal","activity","sleep"];
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const clock=()=>new Intl.DateTimeFormat("en-GB",{timeZone:TZ,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"")&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const validTime=s=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s||"");
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x));
const known=x=>x!==null&&x!==undefined&&String(x).trim()!=="";
const role=id=>staff.find(s=>s.id===id);
const resident=(state,id)=>state.residents.find(r=>r.id===id);
/* Old local data has no active/assignee fields. Read it compatibly without resetting records. */
const isActive=r=>!!r&&r.active!==false;
const caregiverIds=staff.filter(s=>s.role==="照服員").map(s=>s.id);
const assignee=r=>r?.assignee!==undefined?r.assignee:(r?.group==="A 組"?"S01":r?.group==="B 組"?"S02":"");
const activeResidents=state=>state.residents.filter(isActive);
const personOrder=(a,b)=>a.id.localeCompare(b.id,"en",{numeric:true});
const demoAvatars={
 L01:{name:"王伯伯",photo:"assets/avatars/l01.jpg"},
 L02:{name:"李奶奶",photo:"assets/avatars/l02.jpg"},
 L03:{name:"陳阿嬤",photo:"assets/avatars/l03.jpg"},
 L04:{name:"林伯伯",photo:"assets/avatars/l04.jpg"}
};
const bundledPhotos=new Set(Object.values(demoAvatars).map(r=>r.photo));
const safePhoto=p=>typeof p==="string"&&(bundledPhotos.has(p)||p.length<=160000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p));
const fourthResident=()=>({id:"L04",name:"林伯伯",assignee:"S02",active:true,group:"B 組",seat:"04",plan:["attendance","water","toilet","meal","activity"],notice:"",photo:demoAvatars.L04.photo});
// A one-time upgrade for the original fictional roster. Never replace uploaded photos,
// overwrite an occupied ID, restore disabled residents or alter care records.
function withDemoAvatars(state){
 if(state.demoAvatarsVersion===1)return state;
 const originalRoster=["L01","L02","L03"].every(id=>resident(state,id)?.name===demoAvatars[id].name);
 const residents=state.residents.map(r=>{
  const d=demoAvatars[r.id];
  return d&&r.name===d.name&&!r.photo?{...r,photo:d.photo}:r;
 });
 if(originalRoster&&!resident(state,"L04")&&!residents.some(r=>r.name===demoAvatars.L04.name))residents.push(fourthResident());
 return {...state,residents,demoAvatarsVersion:1};
}
function residentSearch(state,{scope="all",group="",query="",includeInactive=false,operator=state.operator,excludeActive=false}={}){
 const q=String(query).trim().normalize("NFKC").toLowerCase();
 return state.residents.filter(r=>(includeInactive||isActive(r))&&(!excludeActive||!isActive(r))&&(scope!=="mine"||assignee(r)===operator)&&(!group||r.group===group)&&(!q||[r.name,r.id,r.seat].some(v=>String(v??"").normalize("NFKC").toLowerCase().includes(q)))).sort(personOrder);
}
function nextResidentId(state){
 let n=1;while(resident(state,"L"+String(n).padStart(2,"0")))n++;return "L"+String(n).padStart(2,"0");
}
function saveResident(state,input,operator,{editId=null}={}){
 if(!role(operator)?.manage)throw Error("僅行政／主管可管理長者");
 const original=editId?resident(state,editId):null;
 if(editId&&!original)throw Error("找不到原長者");
 const id=String(input.id??"").trim().toUpperCase(),name=String(input.name??"").trim(),group=String(input.group??"").trim(),seat=String(input.seat??"").trim(),assigned=String(input.assignee??""),notice=String(input.notice??"").trim(),photo=input.photo??"";
 if(!/^[A-Z0-9][A-Z0-9_-]{0,19}$/.test(id))throw Error("長者編號限 1–20 個英數字、底線或連字號");
 if(original&&id!==original.id)throw Error("已建立的長者編號不可變更");
 if(!original&&resident(state,id))throw Error("長者編號已存在（含停用長者）");
 if(!name||name.length>30||group.length>20||seat.length>20)throw Error("請填寫姓名（最多 30 字），座位最多 20 字");
 if(assigned&&!caregiverIds.includes(assigned))throw Error("請選擇有效的負責照服員");
 if(notice.length>500)throw Error("照護注意事項最多 500 字");
 if(photo!==""&&!safePhoto(photo))throw Error("大頭照格式無效或過大，請重新選擇");
 if(!Array.isArray(input.plan)||!input.plan.length||input.plan.some(k=>!categories[k]))throw Error("請至少選擇一項有效的每日照護計畫");
 const profile={...original,id,name,group,seat,assignee:assigned,notice,photo,plan:[...new Set(input.plan)],active:original?isActive(original):true};
 return {...state,residents:original?state.residents.map(r=>r.id===id?profile:r):[...state.residents,profile]};
}
function setResidentActive(state,id,operator,active){
 if(!role(operator)?.manage)throw Error("僅行政／主管可管理長者");
 const r=resident(state,id);if(!r)throw Error("找不到長者");
 if(typeof active!=="boolean")throw Error("無效狀態");
 return {...state,residents:state.residents.map(p=>p.id===id?{...p,active}:p)};
}
const canReview=(operator,category)=>Boolean(categories[category]&&(categories[category].clinical?role(operator)?.reviewClinical:role(operator)?.reviewGeneral));
const statusLabel={draft:"草稿待補登",pending:"待覆核",returned:"退回補正",confirmed:"已覆核"};
function seed(){
 const day=today(),residents=[
  {id:"L01",name:"王伯伯",assignee:"S01",active:true,group:"A 組",seat:"01",plan:[...defaultPlans],notice:"行走需陪同，吞嚥時留意。",photo:demoAvatars.L01.photo},
  {id:"L02",name:"李奶奶",assignee:"S01",active:true,group:"A 組",seat:"02",plan:["attendance","water","toilet","meal","activity"],notice:"依個人照護計畫記錄。",photo:demoAvatars.L02.photo},
  {id:"L03",name:"陳阿嬤",assignee:"S02",active:true,group:"B 組",seat:"03",plan:["attendance","vital","meal","activity","safety"],notice:"外出活動須留意步態。",photo:demoAvatars.L03.photo},
  fourthResident()
 ];
 const r=(id,residentId,time,category,values,status="confirmed",note="")=>({id,residentId,date:day,time,category,values,status,note,staffId:"S01",createdAt:day+"T"+time+":00+08:00",updatedAt:day+"T"+time+":00+08:00",history:[],reviewer:status==="confirmed"?(categories[category].clinical?"N01":"A01"):null});
 return {version:VERSION,demoAvatarsVersion:1,operator:"S01",residents,records:[
  r("R01","L01","08:25","attendance",{event:"入托簽到",transport:"交通車"}),
  r("R02","L01","09:05","vital",{systolic:"128",diastolic:"76",pulse:"72",temperature:"36.5"}),
  r("R03","L02","10:15","activity",{activity:"手作",participation:"主動參與",emotion:"愉悅",duration:"20"}),
  r("R04","L03","11:45","meal",{meal:"午餐",intake:"1/2"},"draft"),
  r("R05","L02","10:30","water",{amount:"150"},"pending"),
  r("R06","L01","10:40","toilet",{event:"排便正常"},"draft"),
  r("R07","L01","10:50","water",{amount:"200"},"draft"),
  r("R08","L01","11:00","meal",{meal:"午餐"},"draft"),
  r("R09","L02","09:50","meal",{meal:"早餐",intake:"全部"},"pending"),
  r("R10","L01","10:05","activity",{activity:"健康操",participation:"引導下參與",duration:"15"},"pending"),
  r("R11","L01","10:20","vital",{systolic:"126",diastolic:"75",pulse:"73",temperature:"36.4"},"pending"),
  r("R12","L03","09:30","medication",{status:"已配合"},"pending"),
  r("R13","L03","10:25","safety",{event:"情緒異常",action:"陪伴安撫並回報護理人員"},"pending","活動時出現焦躁，已陪伴並交接。")
 ],handoffs:[]};
}
function demoRoster(){
 let state=seed();
 for(let i=5;i<=30;i++){
  const n=String(i).padStart(2,"0"),group=["A 組","B 組","C 組"][Math.floor((i-1)/10)],assigned=i%2===0?"S01":"S02";
  state=saveResident(state,{id:"L"+n,name:"測試長者"+n,group,seat:n,assignee:assigned,notice:"",plan:defaultPlans,photo:""},"A01");
 }
 return state;
}
function validateRecord(r,state,{complete=true}={}){
 const errors=[],meta=categories[r.category];
 if(!resident(state,r.residentId))errors.push("請選擇長者");
 if(!validDate(r.date)||r.date>today())errors.push("請確認實際照護日期");
 if(!validTime(r.time))errors.push("請填實際照護時間");
 if(!meta)return [...errors,"請選擇紀錄類別"];
 const v=r.values||{};
 if(!Object.values(v).some(known)&&!known(r.note))errors.push("請至少填入一項實際觀察");
 for(const f of meta.fields){
  const val=v[f.key];
  if(!known(val)){if(complete&&f.required)errors.push(f.label+"未填");continue;}
  if(f.type==="choice"&&!f.options.includes(String(val)))errors.push(f.label+"選項不正確");
  if(f.type==="number"&&(!/^\d+(?:\.\d+)?$/.test(String(val))||!Number.isFinite(Number(val))||Number(val)<f.min||(f.max!==null&&Number(val)>f.max)))errors.push(f.label+"格式不正確");
 }
 if(complete&&r.category==="vital"){
  if(!meta.fields.some(f=>known(v[f.key])))errors.push("尚未登錄量測數值");
  if(known(v.systolic)!==known(v.diastolic))errors.push("血壓請填入成對數值");
 }
 if(complete&&r.category==="safety"&&!known(r.note))errors.push("異常事件請補充實際情況");
 if(complete&&r.category==="medication"&&v.status==="待護理確認")errors.push("仍待護理確認，請補登實際配合情況");
 return errors;
}
function normalizeValues(category,values){
 const meta=categories[category];if(!meta)return {};
 return Object.fromEntries(meta.fields.filter(f=>known(values?.[f.key])).map(f=>[f.key,String(values[f.key]).trim().slice(0,240)]));
}
const sameMoment=(a,b)=>a.id!==b.id&&a.residentId===b.residentId&&a.category===b.category&&a.date===b.date&&a.time===b.time;
function saveRecord(state,input,operator,{send=false}={}){
 if(!role(operator)?.create)throw Error("目前身分不能新增或補登");
 const previous=input.id?state.records.find(r=>r.id===input.id):null;
 if(input.id&&!previous)throw Error("找不到原始紀錄");
 if(!previous&&!isActive(resident(state,input.residentId)))throw Error("請選擇在案長者；停用長者僅保留既有紀錄");
 if(previous&&(!["draft","returned"].includes(previous.status)||previous.staffId!==operator))throw Error("僅原登錄人員可補登自己的草稿或退回紀錄");
 if(previous&&(input.residentId!==previous.residentId||input.date!==previous.date||input.category!==previous.category))throw Error("補登不可變更原長者、日期及類別；請另建正確紀錄");
 const stamp=new Date().toISOString(),record={id:previous?.id||uid(),residentId:input.residentId,date:input.date,time:input.time,category:input.category,values:normalizeValues(input.category,input.values),note:String(input.note||"").trim().slice(0,500),staffId:operator,status:send?"pending":"draft",createdAt:previous?.createdAt||stamp,updatedAt:stamp,history:previous?[...(previous.history||[]),{at:stamp,by:operator,action:"補登",before:{values:clone(previous.values),time:previous.time,note:previous.note,status:previous.status}}]:[],reviewer:null,reviewNote:previous?.reviewNote||""};
 const errors=validateRecord(record,state,{complete:send});
 if(errors.length)throw Error(errors.join("；"));
 if(send&&state.records.some(r=>r.status!=="draft"&&sameMoment(record,r)))throw Error("相同長者、類別與時間已有紀錄，請先核對，避免重複送出");
 return {...state,records:previous?state.records.map(r=>r.id===record.id?record:r):[...state.records,record]};
}
function batchSave(state,common,rows,operator,{send=true}={}){
 if(!role(operator)?.create)throw Error("目前身分不能批量登錄");
 if(!categories[common.category]?.batch)throw Error("此類別不可批量登錄");
 if(!Array.isArray(rows)||!rows.length)throw Error("請選擇已確認的長者");
 const seen=new Set();let next=state;
 for(const item of rows){
  if(seen.has(item.residentId))throw Error("長者重複選擇");seen.add(item.residentId);
  const values={...common.values,...item.values},input={residentId:item.residentId,date:common.date,time:item.time||common.time,category:common.category,values,note:item.note||""};
  next=saveRecord(next,input,operator,{send});
 }
 return next;
}
function review(state,id,operator,decision,note=""){
 const r=state.records.find(x=>x.id===id);
 if(!r||r.status!=="pending"||!canReview(operator,r.category))throw Error("目前身分無法覆核此紀錄");
 if(!["confirm","return"].includes(decision))throw Error("無效覆核動作");
 if(decision==="return"&&!known(note))throw Error("退回時需填寫補正原因");
 if(decision==="confirm"&&validateRecord(r,state).length)throw Error("資料尚有缺漏，請退回補正");
 const stamp=new Date().toISOString(),updated={...r,status:decision==="confirm"?"confirmed":"returned",reviewer:operator,reviewNote:String(note).trim().slice(0,500),updatedAt:stamp,history:[...(r.history||[]),{at:stamp,by:operator,action:decision==="confirm"?"覆核確認":"退回補正",note:String(note).trim().slice(0,500)}]};
 return {...state,records:state.records.map(x=>x.id===id?updated:x)};
}
/* Selective, atomic transactions on existing independent records. No input is inferred. */
function saveDrafts(state,inputs,operator,{send=false}={}){
 if(!Array.isArray(inputs)||!inputs.length)throw Error("請先選擇紀錄");
 const seen=new Set();let next=state;
 for(const input of inputs){
  if(!input?.id||seen.has(input.id))throw Error("草稿識別碼無效或重複");
  seen.add(input.id);
  try{next=saveRecord(next,input,operator,{send});}
  catch(e){const r=state.records.find(x=>x.id===input.id);throw Error((r?resident(state,r.residentId)?.name+" "+r.time+" "+categories[r.category].label+"：":"")+e.message);}
 }
 return next;
}
function requiresIndividualReview(r){
 const v=r.values||{};
 return r.category==="safety"||
 (r.category==="toilet"&&["排便異常"].includes(v.event))||
 (r.category==="meal"&&(v.swallow==="有嗆咳"||v.intake==="未進食"))||
 (r.category==="activity"&&["低落","焦躁"].includes(v.emotion))||
 (r.category==="medication"&&(["拒服","漏服","待護理確認"].includes(v.status)||known(v.reaction)))||
 (r.category==="sleep"&&v.quality==="不安");
}
function canBatchReview(state,r,operator){
 return r.status==="pending"&&canReview(operator,r.category)&&!requiresIndividualReview(r)&&validateRecord(r,state).length===0;
}
function reviewMany(state,ids,operator){
 if(!Array.isArray(ids)||!ids.length)throw Error("請先勾選已核對紀錄");
 if(new Set(ids).size!==ids.length)throw Error("覆核紀錄重複");
 let next=state;
 for(const id of ids){
  const r=next.records.find(x=>x.id===id);
  if(!r||!canReview(operator,r.category)||r.status!=="pending")throw Error("含有目前身分無法覆核的紀錄，未變更任何資料");
  if(requiresIndividualReview(r))throw Error("含有須個別核對項目，請另行處理");
  if(!canBatchReview(next,r,operator))throw Error("含有缺漏紀錄，請個別退回補正");
  next=review(next,id,operator,"confirm");
 }
 return next;
}
function planStatus(state,id,date){
 const r=resident(state,id);if(!r)return [];
 return r.plan.map(category=>{
  const rs=state.records.filter(x=>x.residentId===id&&x.date===date&&x.category===category);
  return {category,status:rs.some(x=>x.status==="returned")?"returned":rs.some(x=>x.status==="pending")?"pending":rs.some(x=>x.status==="draft")?"draft":rs.some(x=>x.status==="confirmed")?"confirmed":"missing"};
 });
}
function describe(record){
 const meta=categories[record.category],v=record.values||{};
 if(!meta)return "未分類";
 return [...meta.fields.filter(f=>known(v[f.key])).map(f=>f.key==="amount"?v[f.key]+" mL":f.label+"："+v[f.key]),...(known(record.note)?["備註："+record.note]:[])].join("；")||"尚待補充";
}
function familySummary(state,id,date){
 const rs=state.records.filter(r=>r.residentId===id&&r.date===date&&r.status==="confirmed"),lines=[];
 for(const r of rs.sort((a,b)=>a.time.localeCompare(b.time))){
  const v=r.values;
  if(r.category==="meal")lines.push(r.time+" "+v.meal+"攝取 "+v.intake+(known(v.swallow)&&v.swallow!=="未觀察"?"；吞嚥："+v.swallow:""));
  if(r.category==="activity")lines.push(r.time+" 活動："+v.activity+"，"+v.participation+(known(v.emotion)&&v.emotion!=="未觀察"?"，觀察情緒："+v.emotion:""));
  if(r.category==="water")lines.push(r.time+" 已記錄飲水 "+v.amount+" mL");
  if(r.category==="sleep")lines.push(r.time+" 休息情形："+v.rest);
  if(r.category==="attendance")lines.push(r.time+" "+v.event);
 }
 const pending=state.records.filter(r=>r.residentId===id&&r.date===date&&r.status!=="confirmed").length;
 return {lines,pending,missing:(isActive(resident(state,id))?planStatus(state,id,date):[]).filter(x=>x.status==="missing").length};
}
function validateState(s){
 if(!s||s.version!==VERSION||!Array.isArray(s.records)||!Array.isArray(s.residents)||!s.residents.length||!role(s.operator)||!Array.isArray(s.handoffs))throw Error("本機資料格式不相容");
 const ids=new Set(s.residents.map(r=>r.id));
 if(ids.size!==s.residents.length||s.residents.some(r=>!Array.isArray(r.plan)||r.plan.some(k=>!categories[k])||(r.active!==undefined&&typeof r.active!=="boolean")||(r.assignee!==undefined&&r.assignee!==""&&!caregiverIds.includes(r.assignee))||(r.photo!==undefined&&r.photo!==""&&!safePhoto(r.photo)))||s.records.some(r=>!ids.has(r.residentId)||!categories[r.category]||!statusLabel[r.status]||!role(r.staffId)||!r.values))throw Error("本機資料內容不相容");
 return s;
}
return {TZ,VERSION,KEY,staff,categories,defaultPlans,today,clock,validDate,validTime,role,resident,isActive,assignee,activeResidents,residentSearch,nextResidentId,safePhoto,withDemoAvatars,saveResident,setResidentActive,canReview,statusLabel,seed,demoRoster,clone,uid,known,validateRecord,saveRecord,batchSave,saveDrafts,review,requiresIndividualReview,canBatchReview,reviewMany,planStatus,describe,familySummary,validateState};
});

