const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const M=require(process.cwd()+'/ui-preview/core.js');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
const url='http://127.0.0.1:8812/ui-preview/index.html';
const errors=[];
for(const width of [320,360,390,430,768,1280]){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width<=430,hasTouch:width<=430,deviceScaleFactor:1});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.locator('.mode-card').first().waitFor();
 const geo=await page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,right:r.right}};return {scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,summary:[...document.querySelectorAll('.home-summary-card')].map(rect),mode:[...document.querySelectorAll('.mode-card')].map(e=>({...rect(e),border:getComputedStyle(e).border,background:getComputedStyle(e).backgroundColor})),bottom:rect(document.querySelector('.home-bottom'))}});
 assert.equal(geo.scroll,geo.client,'horizontal overflow at '+width);
 assert.equal(geo.summary[0].y,geo.summary[1].y);assert.ok(Math.abs(geo.summary[0].w-geo.summary[1].w)<1);
 assert.ok(geo.mode.every(r=>Math.abs(r.h-geo.mode[0].h)<=1&&Math.abs(r.w-geo.mode[0].w)<1&&r.background===geo.mode[0].background),JSON.stringify(geo.mode));
 assert.ok(geo.mode.every(r=>r.right<=width&&r.b<=geo.bottom.y));assert.ok(geo.summary[0].b<=geo.mode[0].y);
 if(width<=430)assert.ok(geo.mode.every(r=>r.h<=84&&r.h>=44));
 if(width===390||width===1280)await page.screenshot({path:'/tmp/care-preview-'+width+'.png',fullPage:true});
 const navigation=await page.locator('.main-nav').boundingBox();
 assert.ok(await page.locator('.main-nav [data-nav="home"]').isVisible());
 if(width<=760){assert.ok(navigation.y>=760);assert.equal(await page.locator('.main-nav .mobile-nav:visible').count(),5);}
 else{assert.ok(navigation.x===0&&navigation.width>=170);assert.equal(await page.locator('.main-nav [data-nav]:visible').count(),9);}
 for(const route of ['quick','residents','review','reports']){
  await page.locator('.main-nav [data-nav="'+route+'"]').click();await page.waitForURL('**#'+route);await page.locator('.page-heading').waitFor();
  assert.equal(await page.locator('.main-nav [data-nav="'+route+'"]').getAttribute('aria-current'),'page');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0,'overflow '+route+' at '+width);
  await page.locator('.main-nav [data-nav="home"]').click();await page.locator('#home-work-heading').waitFor();
 }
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
  const verify=async()=>{const s=await snapshot(),items=s.records.filter(r=>(r.staffId===s.operator&&['draft','returned'].includes(r.status)&&M.role(s.operator).create)||(r.status==='pending'&&M.canReview(s.operator,r.category))).length+s.handoffs.filter(h=>h.to===s.operator&&!h.done).length;const plans=M.activeResidents(s).flatMap(r=>M.planStatus(s,r.id,M.today()));const checked=plans.filter(p=>p.status==='confirmed').length;assert.equal((await page.locator('#home-todo-count').innerText()).trim(),items+' 項');assert.equal((await page.locator('#home-progress-rate').innerText()).trim(),plans.length?Math.floor(checked*100/plans.length)+'%':'—');assert.equal((await page.locator('#home-record-rate').innerText()).trim(),plans.length?Math.floor(plans.filter(p=>p.status!=='missing').length*100/plans.length)+'%':'—');};
  await verify();
  for(const id of ['A01','N01','S01','S02']){await page.locator('#operator').selectOption(id);await verify();}
  await page.locator('#operator').selectOption('S01');
  await page.locator('#app [href="#todos"]').first().click();await page.locator('#handoffTo').selectOption('S02');await page.locator('#handoffText').fill('測試交班');await page.locator('[data-action="sendHandoff"]').click();
  await page.locator('#operator').selectOption('S02');await page.locator('.back-home').click();await verify();
  assert.equal(await page.locator('#home-todo-count').innerText(),'1 項');
  await page.locator('#app [href="#todos"]').first().click();page.once('dialog',d=>d.accept());await page.locator('[data-action="finishHandoff"]').click();await page.locator('.back-home').click();await verify();
  assert.equal(await page.locator('#home-todo-count').innerText(),'0 項');
  await page.locator('#app [href="#progress"]').click();await page.locator('#progressDate').fill('2026-01-01');assert.ok(await page.getByRole('heading',{name:'歷史進度',exact:true}).isVisible());await page.locator('.back-home').click();await verify();
  await page.locator('#app [href="#progress"]').click();assert.equal(await page.locator('#progressDate').inputValue(),M.today());await page.locator('.back-home').click();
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
// Exercise the new workflow against an isolated 30-person fixture on a phone.
const ctx=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
await p.goto(url+'?demoRoster=30#quick');
await p.locator('#operator').selectOption('S01');
await p.locator('.roster-list [data-id="L01"]').click();
await p.locator('[data-action="category"][data-key="vital"]').click();
await p.locator('#quick-temperature').fill('36.5');
await p.locator('[data-prefix="quick"][data-prop="time"]').fill('08:42');
await p.locator('[data-action="quickNext"]').click();
assert.match(await p.locator('.chosen-person').innerText(),/L02/);
assert.equal(await p.locator('#quick-temperature').inputValue(),'');
assert.equal(await p.locator('[data-action="category"][data-key="vital"]').getAttribute('aria-pressed'),'true');
await p.locator('#quick-temperature').fill('36.6');
await p.locator('[data-prefix="quick"][data-prop="time"]').fill('08:43');
await p.locator('[data-action="quickSave"]').click();
await p.locator('.back-home').click();
await p.locator('[data-mode="batch"]').click();
await p.locator('[data-action="batchcat"][data-key="sleep"]').click();
await p.locator('[data-prefix="batch"][data-key="rest"][data-value="有休息"]').click();
await p.locator('#batch-duration').fill('55');
await p.locator('[data-prefix="batch"][data-prop="time"]').fill('13:00');
await p.locator('[data-prefix="batch"][data-key="quality"][data-value="安穩"]').click();
await p.locator('[data-action="batchAll"]').click();
const exception=p.locator('.batch-row').first();await exception.locator('summary').click();
await exception.locator('select[data-field="rest"]').selectOption('中途醒來');
await exception.locator('input[data-field="duration"]').fill('25');
await p.locator('[data-action="batchPreview"]').click();
assert.equal(await p.locator('.batch-table tbody tr').count(),30);
assert.equal(await p.locator('.batch-difference').count(),1);
assert.match(await p.locator('.batch-difference').innerText(),/中途醒來.*25/);
assert.equal(await p.locator('[data-action="batchCommit"]').isDisabled(),true);
await p.locator('#batchConfirmed').check();await p.locator('[data-action="batchCommit"]').click();
await p.locator('.back-home').click();await p.locator('[data-mode="complete"]').click();
await p.locator('.ledger-overview .ledger-row').first().waitFor();
assert.equal(await p.locator('.ledger-overview .ledger-row').count(),45);
assert.ok(await p.locator('.ledger-overview').innerText().then(t=>t.includes('36.5')&&t.includes('36.6')&&t.includes('中途醒來')));
await p.locator('[data-action="ledgerMode"][data-key="group"]').click();
assert.equal(await p.locator('.ledger-group').count(),30);
await p.locator('[data-action="toggleLedger"]').first().click();
assert.ok(await p.locator('.ledger-group').first().locator('.ledger-row').first().isVisible());
await p.locator('.back-home').click();await p.locator('#operator').selectOption('A01');
await p.locator('#app [href="#todos"]').click();
await p.locator('.todo-group').first().waitFor();
assert.equal(await p.locator('.todo-group').count(),30);
await p.locator('.todo-group summary').first().click();
assert.ok(await p.locator('.todo-group[open] .record-card').first().isVisible());
await p.locator('.back-home').click();await p.locator('.home-shortcut[href="#review"]').click();
await p.locator('.ledger-overview .ledger-row').first().waitFor();
assert.equal(await p.locator('.ledger-overview .ledger-row').count(),45);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0);
await p.locator('[data-action="reviewPickAll"]').click();
assert.equal(await p.locator('[data-review-pick]:checked').count(),33);
await p.locator('[data-action="confirmReviewPicked"]').first().click();
assert.equal(await p.locator('.ledger-overview .chip.confirmed').count(),36);
assert.equal(await p.evaluate(()=>localStorage.getItem(CareModel.KEY)),null);assert.equal(await p.evaluate(()=>localStorage.getItem('care-flow-3mode-v1')),null);
await ctx.close();
assert.deepEqual(errors,[]);await browser.close();console.log('Browser checks passed');
})().catch(e=>{console.error(e);process.exit(1)});
