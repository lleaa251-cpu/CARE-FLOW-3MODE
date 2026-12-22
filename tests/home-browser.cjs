const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const M=require(process.cwd()+'/core.js');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
const url='http://127.0.0.1:8812/index.html';
const errors=[];
for(const width of [320,360,390,430,768,1280]){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width<=430,hasTouch:width<=430,deviceScaleFactor:1});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.locator('.mode-card').first().waitFor();
 const geo=await page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,right:r.right}};return {scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,summary:[...document.querySelectorAll('.home-summary-card')].map(rect),mode:[...document.querySelectorAll('.mode-card')].map(e=>({...rect(e),border:getComputedStyle(e).border,background:getComputedStyle(e).backgroundColor})),bottom:rect(document.querySelector('.home-bottom'))}});
 assert.equal(geo.scroll,geo.client,'horizontal overflow at '+width);
 assert.equal(geo.summary[0].y,geo.summary[1].y);assert.ok(Math.abs(geo.summary[0].w-geo.summary[1].w)<1);
 assert.ok(geo.mode.every(r=>Math.abs(r.h-geo.mode[0].h)<1&&Math.abs(r.w-geo.mode[0].w)<1&&r.border===geo.mode[0].border&&r.background===geo.mode[0].background),JSON.stringify(geo.mode));
 assert.ok(geo.mode.every(r=>r.right<=width&&r.b<=geo.bottom.y));assert.ok(geo.summary[0].b<=geo.mode[0].y);
 if(width<=430)assert.ok(geo.mode.every(r=>r.h<=84&&r.h>=44));
 if(width===390||width===1280)await page.screenshot({path:'/tmp/care-home-'+width+'.png',fullPage:true});
 const shortcuts=page.locator('.home-bottom .home-shortcut');assert.equal(await shortcuts.count(),3);
 const shortcutRects=await shortcuts.evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,top:r.top,left:r.left,right:r.right}}));
 assert.ok(shortcutRects.every(r=>r.h>=44&&Math.abs(r.top-shortcutRects[0].top)<1&&Math.abs(r.w-shortcutRects[0].w)<1&&r.right<=width+1&&r.left>=0));
 for(const route of ['residents','review','reports']){
  const link=page.locator('.home-bottom a[href="#'+route+'"]');await link.waitFor({state:"visible"});
  await link.click();await page.waitForURL('**#'+route);await page.locator(".page-heading").waitFor();
  await page.locator('.brand').click();await page.waitForURL('**#home');await page.locator("#home-work-heading").waitFor();
 }
 if(width===390){
  const snapshot=async()=>page.evaluate(()=>JSON.parse(localStorage.getItem(CareModel.KEY)||JSON.stringify(CareModel.seed())));
  const verify=async()=>{const s=await snapshot(),items=s.records.filter(r=>(r.staffId===s.operator&&['draft','returned'].includes(r.status)&&M.role(s.operator).create)||(r.status==='pending'&&M.canReview(s.operator,r.category))).length+s.handoffs.filter(h=>h.to===s.operator&&!h.done).length;const plans=M.activeResidents(s).flatMap(r=>M.planStatus(s,r.id,M.today()));const checked=plans.filter(p=>p.status==='confirmed').length;assert.equal((await page.locator('#home-todo-count').innerText()).trim(),items+' 項');assert.equal((await page.locator('#home-progress-rate').innerText()).trim(),plans.length?Math.floor(checked*100/plans.length)+'%':'—');};
  await verify();
  for(const id of ['A01','N01','S01','S02']){await page.locator('#operator').selectOption(id);await verify();}
  await page.locator('#operator').selectOption('S01');
  await page.locator('[href="#todos"]').first().click();await page.locator('#handoffTo').selectOption('S02');await page.locator('#handoffText').fill('測試交班');await page.locator('[data-action="sendHandoff"]').click();
  await page.locator('#operator').selectOption('S02');await page.locator('.back-home').click();await verify();
  assert.equal(await page.locator('#home-todo-count').innerText(),'1 項');
  await page.locator('[href="#todos"]').first().click();page.once('dialog',d=>d.accept());await page.locator('[data-action="finishHandoff"]').click();await page.locator('.back-home').click();await verify();
  assert.equal(await page.locator('#home-todo-count').innerText(),'0 項');
  await page.locator('[href="#progress"]').click();await page.locator('#progressDate').fill('2026-01-01');assert.ok(await page.getByRole('heading',{name:'歷史進度',exact:true}).isVisible());await page.locator('.back-home').click();await verify();
  await page.locator('[href="#progress"]').click();assert.equal(await page.locator('#progressDate').inputValue(),M.today());await page.locator('.back-home').click();
  for(const mode of ['quick','complete','batch']){await page.locator('[data-mode="'+mode+'"]').click();await page.waitForURL('**#'+mode);
   if(mode==="quick"){
    const portraits=page.locator(".roster-list .roster-person img");
    await portraits.first().waitFor();assert.equal(await portraits.count(),4);
    for(const img of await portraits.all())await img.evaluate(e=>e.decode());
    assert.ok(await portraits.evaluateAll(images=>images.every(e=>e.naturalWidth===320&&e.naturalHeight===320)));
    assert.ok(await page.locator('.roster-list [data-id="L04"]').innerText().then(t=>t.includes("林伯伯")));
   }
   await page.locator('.back-home').click();}
  const saved=await snapshot();assert.equal(saved.records.length,13);assert.equal(saved.handoffs.length,1);assert.equal(saved.handoffs[0].done,true);
  await page.reload();await verify();
  await page.evaluate(()=>{let s=JSON.parse(localStorage.getItem(CareModel.KEY));s.residents.forEach(r=>r.active=false);localStorage.setItem(CareModel.KEY,JSON.stringify(s))});await page.reload();await verify();
 }
 console.log(width+'px',JSON.stringify({summary:geo.summary.map(r=>r.h),modes:geo.mode.map(r=>r.h),bottom:geo.bottom.y,overflow:geo.scroll-geo.client}));
 await context.close();
}
assert.deepEqual(errors,[]);await browser.close();console.log('Browser checks passed');
})().catch(e=>{console.error(e);process.exit(1)});
