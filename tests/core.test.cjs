const test=require('node:test'),assert=require('node:assert/strict'),M=require('../core.js');
const date=M.today();
const base=(overrides={})=>({residentId:"L01",date,time:"11:07",category:"water",values:{amount:"200"},note:"",...overrides});
test("seed is valid and plans differ",()=>{const s=M.validateState(M.seed());assert.equal(s.residents.length,3);assert.notDeepEqual(s.residents[0].plan,s.residents[1].plan);});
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
