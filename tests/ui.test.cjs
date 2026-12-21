/* Non-browser render smoke tests for every route. Actual visual/browser testing remains separate. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),M=require('../core.js');
test('each route renders its main UI without throwing',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),nodes=new Map(),listeners={},location={hash:'#home'};
 const node=()=>({innerHTML:'',textContent:'',hidden:false,value:'',addEventListener(){},classList:{toggle(){}},setAttribute(){},removeAttribute(){}});
 const doc={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);},querySelectorAll(){return []},addEventListener(){}};
 const env={CareModel:M,document:doc,location,localStorage:{getItem:()=>null,setItem:()=>{}},window:{addEventListener(k,fn){listeners[k]=fn;},scrollTo(){}},setTimeout,clearTimeout,console};
 vm.runInNewContext(source,env);
 const views={home:'快速照護紀錄',quick:'快速照護紀錄',complete:'待補登清單',batch:'批量照護紀錄',residents:'個別每日照護計畫',review:'紀錄清單',reports:'機構照護摘要'};
 for(const [route,label] of Object.entries(views)){location.hash='#'+route;listeners.hashchange();assert.ok(nodes.get('#app').innerHTML.includes(label),route);}
});
