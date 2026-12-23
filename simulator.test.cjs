// Run directly with PLAYWRIGHT pointing at playwright-core and Chrome installed.
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright-core');
const assert = require('node:assert/strict');
const url = require('node:url').pathToFileURL(__dirname + '/site/simulator.html').href;

async function test(page, width) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  page.on('request', request => {
    if (!request.url().startsWith(new URL('.', url).href)) errors.push(request.url());
  });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const rows = page.locator('#timeline button');
  const history = await rows.allTextContents();
  const records = [
    ['980814 · Vending', 'First payment · 13 confirmations', '13', 'fail'],
    ['980814 · Tripwire', 'Coin created · 738 sats', '1', 'fail'],
    ['980823 · Vending', 'Second payment · 4 confirmations', '4', 'pass'],
    ['980835 · Tripwire', 'Coin spent · 1 confirmation', '1', 'fail'],
    ['980836 · Tripwire', 'Same spend · 2 confirmations', '2', 'pass']
  ];
  assert.deepEqual(history, records.map(([stamp, title, , state]) =>
    stamp + title + (state === 'pass' ? '✓ Public match' : '× Mismatch')));
  assert.deepEqual(await rows.locator('.verdict').evaluateAll(nodes => nodes.map(n => n.dataset.state)),
    records.map(row => row[3]));
  const check = async (state, reason, edited = true) => {
    assert.equal(await page.getAttribute('#result','data-state'), state);
    assert.match(await page.textContent('#reason'), reason);
    assert.match(await page.innerText('#result #consequence'), {
      pass: /match alone doesn’t pay out/,
      fail: /mismatch doesn’t trigger a refund/,
      unknown: /doesn’t prove failure or trigger a refund/
    }[state]);
    assert.equal(await page.textContent('#mode'), edited ? 'What if?' : 'On record');
    assert.equal(await page.getAttribute('#mode','data-edited'), String(edited));
    assert.deepEqual(await rows.allTextContents(), history);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  await check('pass', /tag identifies/, false);
  assert.equal(await rows.nth(2).getAttribute('aria-pressed'), 'true');
  assert(await rows.nth(2).evaluate(el => {
    const box = el.getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth;
  }), 'Starting record must be visible');
  if (width <= 760) {
    await page.click('#next');
    await check('fail', /too early/, false);
    await page.click('#next');
    assert(await page.isDisabled('#next'));
    await check('pass', /specified transaction/, false);
    await page.press('#prev', 'Enter');
    await check('fail', /too early/, false);
  }
  const originals = [
    ['fail', /lacks the digest/], ['fail', /Creating/], ['pass', /tag identifies/],
    ['fail', /too early/], ['pass', /specified transaction/]
  ];
  const start = async i => {
    await rows.nth(i).press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id),'desk');
    await check(...originals[i], false);
    assert.equal(await page.locator('#confirmations option:checked').textContent(), records[i][2]);
  };
  const change = (field, value) => page.selectOption('#' + field, value);
  await start(0);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id),'reset');
  await page.focus('#tag');
  await page.keyboard.press('k');
  await check('pass', /tag identifies/);
  await page.press('#reset', 'Space');
  await check(...originals[0], false);
  await start(1);
  assert.doesNotMatch(await page.textContent('#reason'), /too early/);
  await change('confirmations','thirteen');
  await check('fail', /Creating/);
  await change('event','spent');
  await check('pass', /specified transaction/);
  await start(3);
  await change('confirmations','two');
  await check('pass', /specified transaction/);

  for (const [i, cases] of [
    [2, [
      ['amount','short',/599/], ['amount','split',/neither output/],
      ['script','wrong',/different destination/], ['tag','none',/missing/],
      ['tag','duplicate',/exactly one/], ['tag','wrong',/different rule/],
      ['tag','short',/lacks the digest/], ['confirmations','one',/too early/]
    ]],
    [4, [
      ['origin','wrong',/different transaction/], ['output','sibling',/Output 0/],
      ['event','created',/Creating/], ['confirmations','one',/too early/]
    ]]
  ]) {
    await start(i);
    for (const [field,value,reason] of cases) {
      await change(field, value);
      await check('fail', reason);
      await page.click('#reset');
      await check(...originals[i], false);
    }
    for (const select of await page.locator('select').all()) {
      await select.selectOption('unknown');
      await check('unknown', /Missing evidence/);
      await page.click('#reset');
    }
    await change('confirmations','unknown');
    await change(cases[0][0], cases[0][1]);
    await check('fail', cases[0][2]);
  }
  await start(2);
  await change('amount','extra');
  await change('confirmations','two');
  await check('pass', /tag identifies/);
  const refund = page.locator('#desk .refund-note');
  assert.match(await refund.innerText(), /Nobody.*Claim.*75 ETH.*Refund.*preset Bitcoin block.*unspent.*confirms first/s);
  await page.focus('#confirmations');
  await page.keyboard.press('Tab');
  assert(await refund.locator('a').evaluate(link => link === document.activeElement));
  await page.keyboard.press('Enter');
  await page.waitForURL(new URL('explainer.html#claimant', url).href);
  assert.match(await page.innerText('#claimant .notice'), /separate demo/);
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
  try {
    const fallback = await browser.newPage({offline:true, javaScriptEnabled:false});
    await fallback.goto(url);
    assert.deepEqual(await fallback.locator('noscript a').evaluateAll(links =>
      links.map(a => a.getAttribute('href'))), ['payments.html', 'tripwire.html']);
    await fallback.close();
    for (const width of [320,390,841,1280]) {
      const page = await browser.newPage({offline:true, viewport:{width,height:844}});
      await test(page, width);
      console.log('Simulator passed at', width);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
