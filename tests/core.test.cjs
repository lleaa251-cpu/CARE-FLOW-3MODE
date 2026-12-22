const test=require('node:test'),assert=require('node:assert/strict'),M=require('../core.js');
const date=M.today();
const base=(overrides={})=>({residentId:"L01",date,time:"11:07",category:"water",values:{amount:"200"},note:"",...overrides});
test("seed is valid and plans differ",()=>{const s=M.validateState(M.seed());assert.equal(s.residents.length,4);assert.notDeepEqual(s.residents[0].plan,s.residents[1].plan);});
test("quick capture remains a draft; complete preserves its identity and history",()=>{const s=M.seed(),saved=M.saveRecord(s,base(),"S01");const r=saved.records.at(-1);assert.equal(r.status,"draft");assert.equal(s.records.length+1,saved.records.length);const sent=M.saveRecord(saved,{...r,values:{amount:"175"}},"S01",{send:true});const next=sent.records.find(x=>x.id===r.id);assert.equal(next.status,"pending");assert.equal(next.history.length,1);assert.equal(next.history[0].before.values.amount,"200");});
test("incomplete draft may be captured but cannot be sent",()=>{let s=M.seed();s=M.saveRecord(s,base({category:"meal",values:{meal:"午餐"}}),"S01");assert.throws(()=>M.saveRecord(s,s.records.at(-1),"S01",{send:true}),/攝取比例未填/);});
test("batch keeps individual quantities; no unselected person; failed batch is atomic",()=>{const s=M.seed(),common={category:"water",date,time:"11:07",values:{amount:"200"}},rows=[{residentId:"L01",values:{}},{residentId:"L02",values:{amount:"120"},time:"11:10"}];const out=M.batchSave(s,common,rows,"S01");assert.deepEqual(out.records.slice(-2).map(r=>[r.residentId,r.values.amount,r.time,r.status]),[["L01","200","11:07","pending"],["L02","120","11:10","pending"]]);assert.equal(out.records.length,s.records.length+2);assert.throws(()=>M.batchSave(s,common,[...rows,{residentId:"L03",values:{amount:"-50"}}],"S01"),/格式不正確/);assert.equal(s.records.length,M.seed().records.length);});
test("role restrictions, return and resubmit retain original trace",()=>{let s=M.seed(),r=s.records.find(r=>r.id==="R05");assert.throws(()=>M.review(s,r.id,"S01","confirm"),/無法覆核/);assert.throws(()=>M.review(s,r.id,"N01","confirm"),/無法覆核/);assert.throws(()=>M.review(s,r.id,"A01","return"),/補正原因/);s=M.review(s,r.id,"A01","return","確認飲水量");r=s.records.find(x=>x.id===r.id);assert.equal(r.status,"returned");assert.throws(()=>M.saveRecord(s,r,"S02",{send:true}),/原登錄人員/);s=M.saveRecord(s,{...r,values:{amount:"180"}},"S01",{send:true});s=M.review(s,r.id,"A01","confirm");assert.equal(s.records.find(x=>x.id===r.id).status,"confirmed");});
test("family report excludes unconfirmed records and clinical values",()=>{const s=M.seed();const report=M.familySummary(s,"L02",date);assert.ok(report.lines.some(x=>x.includes("手作")));assert.ok(!report.lines.some(x=>x.includes("150")));assert.equal(report.pending,2);assert.ok(!M.familySummary(s,"L01",date).lines.some(x=>x.includes("128")));});
test("same-minute collision not silently sent",()=>{const s=M.seed();const input=base({residentId:"L02",time:"10:30"});assert.throws(()=>M.saveRecord(s,input,"S01",{send:true}),/避免重複/);});
test("app makes no assumptions about missing clinical numbers",()=>{const s=M.seed();assert.throws(()=>M.saveRecord(s,base({category:"vital",values:{systolic:"128"}}),"S01",{send:true}),/成對/);assert.throws(()=>M.saveRecord(s,base({category:"safety",values:{event:"皮膚紅腫",action:"通知護理師"}}),"S01",{send:true}),/補充實際情況/);});

test("group submission sends only selected drafts and keeps original identities",()=>{
 const s=M.seed(),a=s.records.find(r=>r.id==="R06"),b=s.records.find(r=>r.id==="R07"),incomplete=s.records.find(r=>r.id==="R08");
 const out=M.saveDrafts(s,[a,{...b,values:{amount:"180"}}],"S01",{send:true});
 assert.equal(out.records.length,s.records.length);
 assert.equal(out.records.find(r=>r.id==="R06").status,"pending");
 assert.equal(out.records.find(r=>r.id==="R07").values.amount,"180");
 assert.equal(out.records.find(r=>r.id==="R07").history[0].before.values.amount,"200");
 assert.equal(out.records.find(r=>r.id==="R08").status,"draft");
 assert.throws(()=>M.saveDrafts(s,[a,incomplete],"S01",{send:true}),/攝取比例未填/);
 assert.equal(s.records.find(r=>r.id==="R06").status,"draft");
 assert.throws(()=>M.saveDrafts(s,[a,b],"S02",{send:true}),/原登錄人員/);
 assert.throws(()=>M.saveDrafts(s,[a,a],"S01",{send:true}),/重複/);
});
test("multiple draft changes can be saved without submitting the records",()=>{
 const s=M.seed(),r=s.records.find(x=>x.id==="R08"),a=s.records.find(x=>x.id==="R07");
 const out=M.saveDrafts(s,[{...r,values:{meal:"午餐",intake:"3/4"}},{...a,values:{amount:"250"}}],"S01");
 assert.equal(out.records.find(x=>x.id==="R08").status,"draft");
 assert.equal(out.records.find(x=>x.id==="R08").values.intake,"3/4");
 assert.equal(out.records.find(x=>x.id==="R07").history[0].before.values.amount,"200");
});
test("batch review checks role, excludes explicit exceptions, and is atomic",()=>{
 const s=M.seed(),original=JSON.stringify(s),out=M.reviewMany(s,["R05","R09"],"A01");
 for(const id of ["R05","R09"]){const r=out.records.find(x=>x.id===id);assert.equal(r.status,"confirmed");assert.equal(r.reviewer,"A01");assert.equal(r.history.at(-1).action,"覆核確認");}
 assert.equal(out.records.find(x=>x.id==="R10").status,"pending");
 assert.throws(()=>M.reviewMany(s,["R05","R11"],"A01"),/無法覆核/);
 assert.throws(()=>M.reviewMany(s,["R11","R13"],"N01"),/個別核對/);
 assert.throws(()=>M.reviewMany(s,["R05","R05"],"A01"),/重複/);
 assert.equal(JSON.stringify(s),original);
 const nurse=M.reviewMany(s,["R11","R12"],"N01");
 assert.equal(nurse.records.find(x=>x.id==="R13").status,"pending");
 assert.equal(M.review(nurse,"R13","N01","confirm").records.find(x=>x.id==="R13").status,"confirmed");
 assert.ok(M.requiresIndividualReview({category:"meal",values:{swallow:"有嗆咳"}}));
});

test("administrators add and edit residents, immutable ID and plan validation",()=>{
 const s=M.seed(),input={id:"L05",name:"林阿姨",group:"C 組",seat:"05",assignee:"S02",notice:"虛構資料",photo:"",plan:["water","meal"]};
 assert.throws(()=>M.saveResident(s,input,"S01"),/行政/);
 assert.throws(()=>M.saveResident(s,{...input,id:"L01"},"A01"),/已存在/);
 assert.throws(()=>M.saveResident(s,{...input,plan:[]},"A01"),/照護計畫/);
 assert.throws(()=>M.saveResident(s,{...input,assignee:"N01"},"A01"),/照服員/);
 assert.throws(()=>M.saveResident(s,{...input,photo:"https://example.com/photo"},"A01"),/大頭照/);
 const added=M.saveResident(s,input,"A01");assert.equal(added.residents.length,5);
 assert.equal(M.resident(added,"L05").assignee,"S02");
 assert.equal(M.planStatus(added,"L05",date).length,2);
 assert.equal(M.nextResidentId(added),"L06");
 assert.equal(M.residentSearch(added,{scope:"mine",operator:"S02",query:"05"})[0].id,"L05");
 assert.throws(()=>M.saveResident(added,{...input,id:"NEW"},"A01",{editId:"L05"}),/不可變更/);
 const edited=M.saveResident(added,{...input,name:"林阿嬤",photo:"data:image/jpeg;base64,YQ=="},"A01",{editId:"L05"});
 assert.equal(M.resident(edited,"L05").name,"林阿嬤");assert.deepEqual(edited.records,s.records);
 assert.doesNotThrow(()=>M.validateState(edited));
});
test("inactive residents are excluded from new capture but existing drafts and review history stay available",()=>{
 const s=M.seed(),stopped=M.setResidentActive(s,"L01","A01",false);
 assert.equal(M.activeResidents(stopped).length,3);assert.equal(M.residentSearch(stopped,{query:"L01"}).length,0);
 assert.equal(M.residentSearch(stopped,{includeInactive:true,excludeActive:true})[0].id,"L01");
 assert.deepEqual(stopped.records,s.records);
 assert.throws(()=>M.setResidentActive(s,"L01","S01",false),/行政/);
 assert.throws(()=>M.saveRecord(stopped,base(),"S01"),/停用/);
 assert.throws(()=>M.batchSave(stopped,{category:"water",date,time:"11:07",values:{amount:"200"}},[{residentId:"L02"},{residentId:"L01"}],"S01"),/停用/);
 const sent=M.saveDrafts(stopped,[stopped.records.find(r=>r.id==="R06")],"S01",{send:true});
 assert.equal(M.review(sent,"R06","A01","confirm").records.find(r=>r.id==="R06").status,"confirmed");
 const reactivated=M.setResidentActive(stopped,"L01","A01",true);
 assert.doesNotThrow(()=>M.saveRecord(reactivated,base(),"S01"));
});
test("30-resident roster finds name, seat, ID and group; legacy state remains valid",()=>{
 const legacy=M.seed();for(const r of legacy.residents){delete r.active;delete r.assignee;}
 assert.equal(M.residentSearch(M.validateState(legacy),{scope:"mine",operator:"S01"}).length,2);
 const demo=M.demoRoster();assert.equal(M.activeResidents(demo).length,30);
 assert.equal(M.residentSearch(demo,{query:"ｌ３０"})[0].id,"L30");
 assert.equal(M.residentSearch(demo,{query:"30",group:"C 組",scope:"mine",operator:"S01"})[0].id,"L30");
 assert.equal(M.residentSearch(demo,{group:"C 組"}).length,10);
 assert.equal(demo.records.length,legacy.records.length);
});


test("four bundled avatars and upgrade preserve existing custom photos and care data",()=>{
 const s=M.seed(),original=s.residents.slice(0,3).map(r=>{const {photo,...rest}=r;return rest;});
 const old={...s,residents:original,operator:"N01"};delete old.demoAvatarsVersion;
 old.residents[1].photo="data:image/jpeg;base64,YQ==";old.residents[2].active=false;
 const upgraded=M.validateState(M.withDemoAvatars(old));
 assert.equal(upgraded.residents.length,4);assert.equal(upgraded.residents[3].name,"林伯伯");
 assert.equal(upgraded.residents[0].photo,"assets/avatars/l01.jpg");
 assert.equal(upgraded.residents[1].photo,old.residents[1].photo);
 assert.equal(upgraded.residents[2].active,false);assert.equal(upgraded.residents[2].photo,"assets/avatars/l03.jpg");
 assert.deepEqual(upgraded.records,old.records);assert.deepEqual(upgraded.handoffs,old.handoffs);assert.equal(upgraded.operator,"N01");
 assert.equal(M.withDemoAvatars(upgraded),upgraded);
 const existing={...old,residents:[...old.residents,{...s.residents[3],name:"其他長者",photo:""}]};
 assert.equal(M.withDemoAvatars(existing).residents[3].name,"其他長者");
 const deleted={...upgraded,residents:upgraded.residents.map(r=>r.id==="L01"?{...r,photo:""}:r)};
 assert.equal(M.withDemoAvatars(deleted).residents[0].photo,"");
 assert.ok(s.residents.every(r=>M.safePhoto(r.photo)));
 assert.equal(M.safePhoto("assets/avatars/unknown.jpg"),false);
});
