/* Non-browser render smoke tests for every route. Actual visual/browser testing remains separate. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),M=require('../core.js');
test('each route renders its main UI without throwing',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),nodes=new Map(),listeners={},location={hash:'#home'};
 const node=()=>({innerHTML:'',textContent:'',hidden:false,value:'',addEventListener(){},classList:{toggle(){}},setAttribute(){},removeAttribute(){}});
 const doc={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);},querySelectorAll(){return []},addEventListener(){}};
 const env={CareModel:M,document:doc,location,localStorage:{getItem:()=>null,setItem:()=>{}},window:{addEventListener(k,fn){listeners[k]=fn;},scrollTo(){}},setTimeout,clearTimeout,console};
 vm.runInNewContext(source,env);
 const views={home:'選擇紀錄方式',progress:'今日長者紀錄進度',quick:'快速照護紀錄',complete:'待補登清單',batch:'批量照護紀錄',residents:'個別每日照護計畫',review:'紀錄清單',reports:'機構照護摘要'};
 for(const [route,label] of Object.entries(views)){location.hash='#'+route;listeners.hashchange();const html=nodes.get('#app').innerHTML;assert.ok(html.includes(label),route);
  if(route==='home'){
   assert.equal((html.match(/data-action="mode"/g)||[]).length,3);
   assert.ok(!html.includes('entry-panel')&&!html.includes('class="metrics"')&&!html.includes('id="workDate"'),'home is a choice-only portal');
   assert.ok(html.includes('href="#progress"')&&html.includes('href="#residents"')&&html.includes('href="#review"')&&html.includes('href="#reports"'),'all secondary pages remain reachable');
  }else assert.ok(!html.includes('data-action="mode"'),'mode selector is only on the homepage');}
});

test('grouped draft submission and supervisor review work through the actual event handlers',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),nodes=new Map(),listeners={},events={},location={hash:'#complete'};
 let data=null;
 const node=()=>({innerHTML:'',textContent:'',hidden:false,value:'',addEventListener(k,fn){this[k]=fn;},classList:{toggle(){},add(){},remove(){}},setAttribute(){},removeAttribute(){}});
 const doc={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);},querySelectorAll(){return []},getElementById(){return null},addEventListener(k,fn){events[k]=fn;}};
 const env={CareModel:M,document:doc,location,localStorage:{getItem:()=>data,setItem:(k,v)=>{data=v;}},window:{addEventListener(k,fn){listeners[k]=fn;},scrollTo(){}},setTimeout:()=>0,clearTimeout:()=>{},confirm:()=>true,console};
 vm.runInNewContext(source,env);
 const html=()=>nodes.get('#app').innerHTML;
 const click=async(action,more={})=>events.click({target:{closest:()=>({dataset:{action,...more},disabled:false})}});
 const state=()=>JSON.parse(data);
 const route=r=>{location.hash='#'+r;listeners.hashchange();};
 assert.ok(html().includes('王伯伯')&&html().includes('排便正常')&&html().includes('200 mL'),'all records immediately readable');
 await click('toggleDraft',{id:'R08'});
 assert.ok(html().includes('data-prefix="draft:R08"'));
 nodes.get('#app').input({target:{dataset:{prefix:'draft:R08',field:'intake'},value:'1/2'}});
 await click('saveFullChanges');
 assert.equal(state().records.find(r=>r.id==='R08').values.intake,'1/2');
 await click('fullPickGroup',{id:'L01'});
 assert.ok(html().includes('已勾選 3 筆'));
 await click('sendFullPicked');
 for(const id of ['R06','R07','R08'])assert.equal(state().records.find(r=>r.id===id).status,'pending');
 assert.equal(state().records.find(r=>r.id==='R04').status,'draft');
 nodes.get('#operator').change({target:{value:'A01'}});
 route('review');
 await click('reviewPickGroup',{id:'L02'});
 assert.ok(html().includes('已勾選 2 筆'));
 await click('confirmReviewPicked');
 for(const id of ['R05','R09'])assert.equal(state().records.find(r=>r.id===id).status,'confirmed');
 assert.equal(state().records.find(r=>r.id==='R10').status,'pending');
 nodes.get('#operator').change({target:{value:'N01'}});
 route('review');
 await click('reviewPickGroup',{id:'L03'});
 assert.ok(html().includes('個別核對')&&html().includes('個別確認'));
 await click('confirmReviewPicked');
 assert.equal(state().records.find(r=>r.id==='R12').status,'confirmed');
 assert.equal(state().records.find(r=>r.id==='R13').status,'pending');
});
