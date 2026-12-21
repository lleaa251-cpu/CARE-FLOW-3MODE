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
