const {chromium}=require(process.env.PLAYWRIGHT || 'playwright-core');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(__dirname+'/site/explainer.html').href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
 try{
  for(const width of [320,390,899,900,1280]){
   const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>{
    if(r.request().url().startsWith(new URL('.',url).href)) return r.continue();
    errors.push(r.request().url());return r.abort();
   });
   const home = new URL('index.html', url).href;
   await page.goto(home);
   await page.click('.choices a[href="explainer.html"]');
   assert.equal(page.url(), url);
   assert.equal(await page.locator('.mast [aria-current="page"]').innerText(), 'Guide');
   await page.goto(url + '#pool');
   await page.evaluate(() => document.fonts.ready);
   assert.equal(await page.innerText('.rail a[href="#claimant"] span:first-of-type'), 'Refund');
   for (const hash of ['#pool', '#proof', '#claimant']) {
    if (hash !== '#pool') await page.click('.rail a[href="' + hash + '"]');
    await page.waitForFunction(id => {
     const nav = document.querySelector('.mast nav').getBoundingClientRect();
     const mast = document.querySelector('.mast').getBoundingClientRect();
     const section = document.querySelector(id).getBoundingClientRect();
     return nav.top >= 0 && nav.bottom <= mast.bottom && Math.abs(section.top - mast.bottom) < 2;
    }, hash, {timeout:3000});
   }
   // A low snapshot leaves a way to explore refunds without authorising a claim.
   await page.click('.rail a[href="#pool"]');
   assert.equal(page.url(), url + '#pool');
   await page.press('[data-eth="74.99"]', 'Enter');
   assert.match(await page.innerText('#pool-status'), /can’t unlock the reward or trigger a refund/);
   assert(await page.isHidden('#to-proof'));
   assert.match(await page.innerText('#pool .refund-note'), /Nobody.*refund key.*unspent.*refund confirms first/s);
   await page.focus('[data-eth="76.24"]');
   await page.keyboard.press('Tab');
   assert(await page.locator('#pool .refund-note a').evaluate(a => a === document.activeElement));
   await page.keyboard.press('Enter');
   await page.waitForURL(url + '#claimant');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(() => document.activeElement.dataset.key), 'lock');
   await page.press('[data-height="982151"]','Space');
   assert.match(await page.innerText('#claim-status'), /Neither.*height alone pays nothing/);
   assert.match(await page.getAttribute('#height', 'aria-valuetext'), /refund height reached/);
   await page.press('[data-key=refund]','Space');
   await page.press('[data-height="982150"]','Enter');
   assert.match(await page.innerText('#claim-status'), /too early.*982,151/);
   await page.press('#height','ArrowRight');
   assert.match(await page.innerText('#claim-status'), /refund path is open.*No proof of failure/);
   assert.equal(await page.getAttribute('[data-height][aria-current=true]', 'data-height'), '982151');
   await page.press('#height','ArrowRight');
   assert.equal(await page.locator('[data-height][aria-current=true]').count(), 0);
   await page.press('#reset-claim','Enter');
   assert.equal(await page.getAttribute('[data-height][aria-current=true]', 'data-height'), '981053');
   assert.equal(await page.getAttribute('[data-eth][aria-current=true]', 'data-eth'), '74.99');
   await page.click('.mast a[href="simulator.html"]');
   assert.equal(page.url(), new URL('simulator.html',url).href);
   await page.goBack();
   await page.click('.mast a[href="index.html#demos"]');
   assert.equal(page.url(), home+'#demos');
   await page.goto(url);
   assert.equal(await page.inputValue('#eth'),'76.24');
   const result=await page.evaluate(async()=>{
    await document.fonts.ready;
    const q=s=>document.querySelector(s), click=s=>q(s).click(), text=s=>q(s).textContent;
    const check=(ok,s)=>{if(!ok)throw Error(s)};
    const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((sum,value,i)=>{
     const v=value/255;
     return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    },0);
    const outcome=(selector,value)=>{
     const node=q(selector);
     check(node.dataset.result===value,selector+' result');
     if(value){
      const fg=luminance(getComputedStyle(node).color);
      const bg=luminance(getComputedStyle(node.closest('.chapter')).backgroundColor);
      check(Math.max(fg+.05,bg+.05)/Math.min(fg+.05,bg+.05)>=4.5,selector+' contrast');
     }
     if(value)check(getComputedStyle(node,'::before').content.includes(value==='pass'?'✓':'×'),selector+' symbol');
    };
    click('[data-eth="74.99"]');outcome('#pool-status','fail');click('#prove');click('#open');click('#sign');
    check(text('#sign-status').startsWith('No key'),'below');
    check(text('#bitcoin .rec').includes('1,007,108') && text('#limits').includes('dialethia'),'record context');
    const tags=[...document.querySelectorAll('.drawing .tag')];
    check(tags.length===5 && tags.every(t=>t.textContent==='Simulation' && t.offsetWidth &&
      t.getBoundingClientRect().bottom<=t.nextElementSibling.getBoundingClientRect().top+1),'drawing labels');
    click('[data-eth="75"]');
    outcome('#pool-status','pass');
    check(!q('#to-proof').hidden && text('#pool-status').includes('proof can unlock') &&
      q('#pool .refund-note').offsetHeight && q('[data-eth][aria-current=true]').dataset.eth==='75','claim and refund independent');
    const watch=new MutationObserver(()=>{});
    for(const id of ['#eth-out','#height-out'])watch.observe(q(id),{childList:true,subtree:true,characterData:true});
    click('#prove');
    check(q('#challenge').hidden,'hide changes until first pass');
    click('[data-alter="1"]');click('#open');
    check(q('#to-bitcoin').hidden,'no skipping the first check');
    click('#check');
    check(!q('#challenge').hidden && !q('#to-lock').hidden && text('#check-status').startsWith('Pass'),'original first');
    outcome('#check-status','pass');
    check(getComputedStyle(q('#retry-status')).display!=='none','live feedback ready');
    const green=getComputedStyle(q('#check-status')).color;
    check(getComputedStyle(q('.gauge')).color===green,'pass drawing');
    click('#open');click('#sign');
    outcome('#lock-status','pass');outcome('#sign-status','pass');
    check(!q('#to-bitcoin').hidden && text('#sign-status').startsWith('Signed'),'straight through');
    for(let i=0;i<5;i++){
     const sel='[data-alter="'+i+'"]';
     click(sel);outcome('#check-status','');outcome('#retry-status','');
     click('#recheck');click('#open');
     outcome('#retry-status','fail');outcome('#lock-status','fail');
     const red=getComputedStyle(q('#retry-status')).color;
     check(red!==green && getComputedStyle(q('.gauge')).color===red,'fail drawing');
     check(text('#retry-status').startsWith('Fail') && q('#to-lock').hidden && text('#lock-status').includes('closed'),'changed input '+i);
     click(sel);
    }
    click('#recheck');click('#open');click('#sign');
    outcome('#retry-status','pass');
    check(!q('#after-recheck').hidden,'continue below the optional controls');
    check(text('#retry-status').startsWith('Pass') && text('#sign-status').startsWith('Signed'),'valid');
    click('[data-eth="75"]');click('[data-key="lock"]');
    check(text('#sign-status').startsWith('Signed') && !watch.takeRecords().length,'unchanged outputs');
    watch.disconnect();
    const background=luminance(getComputedStyle(q('#bitcoin .rec')).backgroundColor);
    for(const button of document.querySelectorAll('[data-ask]')){
     button.click();
     const style=getComputedStyle(q('#bytes'));
     check((luminance(style.color)+.05)/(background+.05)>=4.5,'signature contrast');
     check(style.opacity==='1' && text('#ask-status').length>20,'signature readability');
    }
    for(let mask=0;mask<8;mask++){
     click('#reset-claim');
     ['lock','claimant','refund'].forEach((key,i)=>{if(mask&(1<<i))click('[data-key="'+key+'"]')});
     for(const height of [981053,982150,982151]){
      click('[data-height="'+height+'"]');
      const key=(mask&3)===3, refund=(mask&4)&&height>982150;
      check(text('#claim-status').startsWith(key?(refund?'Both':'The main'):refund?'The refund':'Neither'),mask+' '+height);
      if(mask===7)check(text('#claim-status').includes(refund?'confirms first':'too early'),'both paths at '+height);
     }
    }
    check(text('#sign-status').startsWith('Signed'),'demos leaked state');
    click('[data-eth="76.24"]');
    outcome('#check-status','');outcome('#retry-status','');
    check(q('#challenge').hidden && text('#pool-status').startsWith('New simulation') && text('#prove-status').startsWith('No proof') &&
      text('#lock-status').startsWith('Closed') && text('#sign-status').startsWith('No key'),'new balance');
    click('#prove');click('#reset');
    check(text('#prove-status').startsWith('No proof'),'explicit reset at default');
    return document.documentElement.scrollWidth<=innerWidth;
   });
   assert.ok(result);
   if(width===390){
    await page.evaluate(()=>{document.querySelector('#prove').click();document.querySelector('#check').click()});
    for(const [width,height] of [[390,720],[390,844],[412,915],[430,932],[768,1024]]){
     await page.setViewportSize({width,height});
     await page.evaluate(()=>{
      const first=document.querySelector('[data-alter]');
      first.focus();
      scrollBy(0,first.getBoundingClientRect().top-360);
     });
     await page.keyboard.press('Shift+Tab');
     assert.ok(await page.evaluate(()=>{
      const link=document.querySelector('#to-lock');
      return document.activeElement===link && link.getBoundingClientRect().top>=document.querySelector('#proof .art').getBoundingClientRect().bottom+4;
     }), 'reverse tab at '+width+'x'+height);
    }
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>document.querySelector('#reset').click());
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>document.querySelector('#prove').click());
    assert.match(await page.textContent('#prove-status'),/Working/);
    await page.evaluate(()=>{
     const slider=document.querySelector('#eth');
     slider.value='75';
     slider.dispatchEvent(new Event('input'));
    });
    // Let the original 2.4 second animation expire.
    await page.waitForTimeout(2600);
    assert.match(await page.textContent('#prove-status'),/^No proof/);
    assert.match(await page.textContent('#eth-out'),/^75.00 ETH$/);
   }
   assert.deepEqual(errors,[]);
   await page.close();console.log(width,'passed');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
