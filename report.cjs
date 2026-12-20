// Generate a standalone snapshot only after both historical records have been checked.
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { writeFileSync, renameSync } = require('node:fs');

let result;
try {
  result = JSON.parse(execFileSync(process.execPath,
    [join(__dirname, 'payments.cjs'), '--json'], { encoding: 'utf8' }));
} catch {
  console.error('No new snapshot. Run node payments.cjs to check the evidence.');
  process.exit(1);
}
assert.equal(result.status, 'verified');
assert.equal(result.tip, 980826);
assert.equal(result.minimumConfirmations, 2);
assert.equal(result.proof, 'verified');
assert.equal(result.redemptionSignature, 'verified');
assert.equal(result.lockHeader, 'unavailable');
const [a, b] = result.payments;
assert.equal(a.reason, 'TAG_LENGTH');
assert.equal(b.reason, 'MATCH');
assert.equal(b.tagHex.slice(64), result.statementDigest);
assert.equal(result.payments.length, 2);
assert.equal(a.matches, false);
assert.equal(b.matches, true);
assert.equal(a.tagBytes, 32);
assert.equal(b.tagBytes, 64);
assert.equal(a.tagHex, b.tagHex.slice(0, 64));
assert.equal(a.script, b.script);
assert.match(a.script, /^[0-9a-f]{44}$/);
for (const p of [a, b]) {
  assert.equal(p.sats, 600);
  assert.match(p.txid, /^[0-9a-f]{64}$/);
  assert.match(p.tagHex, /^[0-9a-f]+$/);
  assert.equal(p.tagHex.length, p.tagBytes * 2);
  assert(Number.isInteger(p.height) && Number.isInteger(p.confirmations));
  assert.equal(p.height + p.confirmations - 1, result.tip);
}

function bytes(hex, label) {
  const cells = hex ? hex.match(/../g) : Array(32).fill('·');
  return `<div class="part"><h3>${label}</h3>
    <div class="bytes">${cells.map(x => `<span>${x}</span>`).join('')}</div></div>`;
}
function card(p, name) {
  const digest = p.tagHex.slice(64);
  return `<article class="${p.matches ? 'match' : 'short'}">
  <header><h2>Payment ${name}</h2><b>${p.matches ? '✓ Public match' : '× Tag too short'}</b></header>
  <p class="amount">600 sats</p>
  <p class="meta">Block ${p.height.toLocaleString('en-US')} · ${p.confirmations} confirmations</p>
  <div class="bar">OP_RETURN <span>${p.tagBytes} / 64 bytes</span></div>
  <div class="parts">${bytes(p.tagHex.slice(0, 64), 'First 32 bytes')}${bytes(digest, digest ? 'Statement digest' : 'Missing digest')}</div>
  <p>${digest ? 'The first half identifies a claimant key. The second half matches the Vending statement digest.' :
    'The tag ends after the first 32 bytes. It has no room for the digest that identifies this statement.'}</p>
  <details><summary>Transaction details</summary>Transaction ID<code>${p.txid}</code>Output 0 script<code>${p.script}</code>OP_RETURN script<code>6a${p.tagBytes.toString(16)}${p.tagHex}</code></details></article>`;
}

const html = `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Two payments, one match · Taxis</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#11110f;color:#f6f0df;font:16px/1.5 system-ui}
main{width:min(1020px,92%);margin:auto;padding:28px 0 60px}
nav,header,.bar,.parts{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}
nav,h3,.bar,.meta,b,code,summary{font:13px/1.55 ui-monospace,monospace}
nav{padding-bottom:16px;border-bottom:1px solid #42413a;color:#beb9a9}
strong{color:#ffa636;letter-spacing:.09em}h1,h2,.amount{font:400 30px/1.12 Georgia,serif;margin:0}
h1{font-size:clamp(38px,6vw,78px);letter-spacing:-.045em;margin:44px 0 12px}
em{color:#ffac42}p{color:#cecbbf;margin:14px 0}.intro{max-width:730px;font-size:18px}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:30px 0}
article{background:#1b1b18;border:1px solid #3c3b33;border-radius:16px;padding:clamp(15px,2.3vw,28px);--accent:#ffb153}
.match{--accent:#91dfbc}b{color:var(--accent);border:1px solid currentColor;border-radius:20px;padding:3px 10px}
.amount{margin-top:24px;color:#fff9ed;font-size:40px}.meta{margin:5px 0 20px;color:#bbb7aa}
.bar{border-top:1px solid #403e37;padding-top:16px}.bar span,.part:last-child{color:var(--accent)}
.parts{flex-wrap:nowrap;gap:12px}.part{flex:1;min-width:0}h3{margin:12px 0 6px;font-size:12px}
.bytes{display:grid;grid-template-columns:repeat(8,1fr);gap:3px;font:clamp(10px,1.2vw,13px)/2 monospace;text-align:center}
.bytes span{background:#30302b;border-radius:3px}.match .part:last-child span{background:#23382f}
.short .part:last-child span{background:transparent;outline:1px dashed #694f2d;outline-offset:-1px}
details{border-top:1px solid #403e37;color:#c4bfae;font-size:14px;margin-top:18px}
summary{padding:14px 0 0;cursor:pointer;color:#faf1db}details[open] summary{padding-bottom:15px}
code{display:block;overflow-wrap:anywhere;color:#fff9ea;margin:4px 0 12px;user-select:all}
footer{max-width:850px}footer p{font-size:15px}footer h2{font-size:24px}
@media(max-width:840px){section{grid-template-columns:1fr}.bytes{font-size:clamp(10px,3vw,14px)}}
@media(max-width:380px){.parts{display:block}.bytes{font-size:12px}}
</style>
<main><nav><strong>● TAXIS / VENDING</strong> Offline snapshot · Bitcoin block 980,826</nav>
<h1>Two payments, <em>one match.</em></h1>
<p class="intro">Both transactions sent 600 sats to the same Bitcoin address and had at least two confirmations. Vending also requires a 64-byte tag. Compare the two payloads below.</p>
<section>${card(a, 'A')}${card(b, 'B')}</section>
<footer><h2>What the comparison tells us</h2>
<p>Both tags start with the same 32 bytes. Only B includes the digest. Payment A happened before this lock was funded. We use it for comparison and make no assumption about the sender’s intent.</p>
<p>This snapshot checks public payment conditions. The private claimant signature and the exact payment used in the proof remain unknown. A match alone cannot establish a right to spend.</p>
<details><summary>Proof and redemption checks</summary><p>The published proof and the separate Bitcoin redemption signature both verified. The publisher discarded the lock file, so the replay used the supplied nonce words and could not check them against the original lock header.</p>
Expected statement digest<code>${result.statementDigest}</code></details>
</footer></main></html>`;
const file = join(__dirname, 'data', 'payments.html');
writeFileSync(file + '.tmp', html);
renameSync(file + '.tmp', file);
console.log(file);
