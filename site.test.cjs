// Optional local smoke test. Set PLAYWRIGHT to a local playwright-core installation.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL, fileURLToPath } = require('node:url');
const { join } = require('node:path');
const { existsSync } = require('node:fs');

async function main() {
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
  try {
    const p = await browser.newPage({ offline: true });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('requestfailed', r => errors.push(r.url()));
    p.on('request', r => { if (!r.url().startsWith('file:')) errors.push(r.url()); });
    // Keep the test independent of the system clipboard.
    await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: async text => { window.copied = text; } }
    }));
    const ids = {};
    const links = [];
    for (const slug of ['index','75eth','tripwire','vending','claimant','payments','verify','explainer','simulator']) {
      const url = pathToFileURL(join(__dirname, 'site', slug + '.html')).href;
      await p.goto(url);
      await p.evaluate(() => document.fonts.ready);
      ids[url] = await p.locator('[id]').evaluateAll(nodes=>nodes.map(n=>n.id));
      links.push(...await p.locator('a').evaluateAll(nodes=>nodes.map(n=>n.href)));
      assert.equal(await p.locator('h1').count(),1);
      assert.deepEqual(await p.locator('header nav[aria-label="Main"] a').evaluateAll(nodes =>
        nodes.map(a => a.getAttribute('href'))), ['explainer.html','simulator.html','index.html#demos']);
      if (!['index','explainer','simulator'].includes(slug)) {
        assert.equal(await p.locator('header nav [aria-current="true"]').getAttribute('href'), 'index.html#demos');
        assert.equal(await p.locator('main .newcomer a').getAttribute('href'), 'explainer.html');
        const tools = p.getByRole('navigation', {name:'Research tools'});
        assert.equal(await tools.count(), 1);
        assert.deepEqual(await tools.locator('a').evaluateAll(nodes =>
          nodes.map(a => [a.getAttribute('href'), a.getAttribute('aria-current')])), [
          ['index.html', null], ['payments.html', slug === 'payments' ? 'page' : null],
          ['verify.html', slug === 'verify' ? 'page' : null]
        ]);
      }
      if (slug === 'index' || slug === 'simulator') {
        assert(await p.locator('.learn img').evaluate(el => el.naturalWidth > 0));
        assert.equal(await p.locator('h1').evaluate(el => getComputedStyle(el).fontWeight), '750');
      }
      if (slug === 'index') {
        assert.equal(await p.textContent('.byline'),
          'I’m dialethia. I checked the proofs and Bitcoin signatures from three demonstrations by z0r0z.');
        assert.equal(await p.textContent('#demos .heading .eyebrow'), 'Research archive · 19–21 Dec 2026');
        assert.equal(await p.locator('#demos .art').count(), 3);
        assert.deepEqual(await p.locator('.paths a').evaluateAll(nodes =>
          nodes.map(a => a.getAttribute('href'))), ['explainer.html','simulator.html','#demos']);
        assert.equal(await p.locator('.flow li').count(), 3);
        const snapshot = async (id, visible, hidden) => {
          assert(await p.isChecked(id));
          assert.equal(await p.locator('.flow ' + visible + ':visible').count(), 2);
          assert.equal(await p.locator('.flow ' + hidden + ':visible').count(), 0);
          const refund = p.locator('.primer .refund-note');
          assert(await refund.isVisible());
          assert.match(await refund.innerText(), /Nobody has to.*preset Bitcoin block.*unspent.*even if the campaign met its goal/s);
          assert.equal(await refund.locator('a').getAttribute('href'), 'explainer.html#claimant');
        };
        await snapshot('#met', '.yes', '.no');
        await p.focus('#met');
        await p.keyboard.press('ArrowRight');
        await snapshot('#short', '.no', '.yes');
        assert.match(await p.innerText('.flow li:nth-child(2)'), /74 ETH falls below the goal.*Nobody can make a valid proof/s);
        assert.equal(await p.innerText('.flow .no h3 >> nth=1'), '× Goal unmet');
        assert.match(await p.innerText('.flow li:last-child'), /can’t unlock the reward.*earlier qualifying balance could still work/s);
        assert.match(await p.innerText('#demos .small'), /reports opening the locks/);
        assert.match(await p.innerText('.about'), /contributed to Tacit/);
        await p.locator('label[for=met]').click();
        await snapshot('#met', '.yes', '.no');
        assert.deepEqual(await p.locator('.choices a').evaluateAll(nodes =>
          nodes.map(a => a.getAttribute('href'))), ['explainer.html','simulator.html']);
      }
      if (slug === 'explainer') {
        for (const label of ['← All demonstrations','Explore the evidence behind the demonstrations →']) {
          assert.equal(await p.getByRole('link', {name:label,exact:true}).getAttribute('href'), 'index.html#demos');
        }
        assert.equal(await p.locator('main a[href="simulator.html"]').count(), 1);
        const destinations = await p.locator('.hero .lede a, #pool .head a, .further a').evaluateAll(nodes =>
          nodes.map(a => [a.href, a.relList.contains('noreferrer')]));
        const official = 'https://tacit.finance/';
        assert.deepEqual(destinations, [
          'https://x.com/z0r0zzz', official+'taxis/', official+'starfish/', official,
          official, official+'starfish/docs/', official+'taxis/#build',
          'https://github.com/dialethia/taxis-verification'
        ].map(url => [url,true]));
      }
      if (slug === 'claimant') {
        const result = require('./claimant.cjs').replay();
        const body = await p.locator('main').textContent();
        for (const value of [result.address,result.digest,result.funding,result.spending,'Experimental','no Taxis proof','This replay did not compare the claimant’s public key with a Taxis proof statement.']) {
          assert.ok(body.includes(value),value);
        }
      }
      if (slug === 'payments') {
        for (const part of ['digest','shared','all']) {
          await p.click(`[data-part="${part}"]`);
          assert.equal(await p.locator('.pair').getAttribute('data-focus'),part);
          assert.equal(await p.locator('.filters [aria-pressed=true]').getAttribute('data-part'),part);
        }
        assert.equal(await p.locator('.no .bytes span').count(),64);
        assert.equal(await p.locator('.yes .bytes span').count(),64);
      }
      for (const width of [320,390,620,640,768,841,1024,1280,1600]) {
        await p.setViewportSize({width,height:850});
        if (slug === 'index') {
          assert.ok(await p.locator('.art').evaluateAll(cards => cards.every(card =>
            card.querySelector('.mono').getBoundingClientRect().right <
            card.querySelector('.badge').getBoundingClientRect().left)), 'badge overlap at ' + width);
        }
        for (const open of [false,true]) {
          await p.locator('details').evaluateAll((nodes,open)=>nodes.forEach(n=>n.open=open),open);
          const overflow = await p.evaluate(()=>[...document.querySelectorAll('html,main,nav,article,.hero,.wrap:not(.lead),.code,.panel,.bytes,.card,code')].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>el.className || el.tagName));
          assert.deepEqual(overflow,[],slug+' overflow at '+width+' '+overflow);
        }
      }
      for (const button of await p.locator('[data-copy]').all()) {
        await button.click();
        assert.equal(await p.evaluate(()=>window.copied),await button.evaluate(b=>b.closest('.code').querySelector('code').textContent));
      }
      // Without clipboard support the user can still copy the exact selected value.
      const first = p.locator('[data-copy]').first();
      if (await first.count()) {
        await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
        await first.click();
        assert.equal(await first.textContent(), 'Selected');
        const expected = await first.evaluate(b => b.closest('.code').querySelector('code').textContent);
        assert.equal(await p.evaluate(() => getSelection().toString()), expected);
      }
      console.log(slug, 'passed');
    }
    for (const href of links) {
      const [path,anchor] = href.split('#');
      if (path.startsWith('https://')) continue;
      assert(existsSync(fileURLToPath(path)),href);
      if (anchor) assert(ids[path].includes(anchor),href);
    }
    assert.deepEqual(errors,[]);
    console.log('Local links and anchors passed. No network requests.');
  } finally {
    await browser.close();
  }
}
main().catch(e=>{ console.error(e); process.exitCode=1; });
