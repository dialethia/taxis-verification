// Rebuild the local exhibit from the same offline fixtures as the published verifier.
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const run = (...args) => execFileSync(process.execPath, args, {cwd: __dirname, encoding: 'utf8'});
const read = name => JSON.parse(readFileSync(path.join(__dirname, 'data', name)));
const revision = 'ba821b7520c99ce78279f2732d9e7adb33efe01a';
const repo = 'https://github.com/dialethia/taxis-verification';
const source = repo + '/blob/' + revision + '/';
const proofFiles = 'https://gist.github.com/z0r0z/4d9c615db3ae77c13b03dfc939e6df76/';
const num = x => x.toLocaleString('en-US');
const arrow = '<span aria-hidden="true">↗</span>';
const out = (url, name) => `<a class="out" href="${url}" target="_blank" rel="noopener noreferrer">${name} ${arrow}</a>`;
const modes = ['75eth','tripwire','vending'];
const demos = [
  {
    name: '75 ETH', type: 'Balance', file: 'README.md', flag: '--bitcoin',
    intro: 'A Bitcoin payout depended on Starfish holding at least 75 ETH.',
    question: 'Did Starfish meet the 75 ETH threshold in the demonstration?',
    condition: 'The statement names the Starfish pool on Ethereum mainnet and sets a minimum balance of 75 ETH. The public statement leaves the exact balance and block unspecified.',
    event: 'Ethereum balance observed',
    observation: true,
    detail: 'On 20 December 2026, two Ethereum providers reported 76.24385364 ETH at block 26,671,834. The proof leaves open which qualifying block the prover used.',
    caveat: 'The replay relies on explorer records for Bitcoin transaction identities and heights. It does not check Bitcoin inclusion or Ethereum consensus.',
    extra: out('https://etherscan.io/block/26671834', 'Ethereum block 26,671,834')
  },
  {
    name: 'Tripwire', type: 'Spent coin', file: 'TRIPWIRE.md', flag: '--tripwire',
    intro: 'A Bitcoin payout depended on a separate coin being spent.',
    question: 'Was a specific Bitcoin output spent?',
    condition: 'The statement identifies a beneficiary and a specific Bitcoin output by transaction ID and output index. The gate requires a spend with two confirmations and a beneficiary signature.',
    event: 'Trigger coin spent',
    detail: 'Mempool.space and Blockstream report that output 2 held 738 sats. A transaction in block 980,835 spent that output. Block 980,836 provided the second confirmation. The replay checks the trigger’s inclusion against linked Bitcoin headers.',
    caveat: 'The observed spend fits the condition. The precise witness and beneficiary signature remain private. Funding and redemption heights come from explorers.',
    extra: out('https://mempool.space/tx/' + require('./tripwire.cjs').transactions.origin, 'Original output') + ' · ' +
      out('https://mempool.space/tx/' + require('./tripwire.cjs').transactions.trigger, 'Trigger transaction')
  },
  {
    name: 'Vending', type: 'Payment', file: 'VENDING.md', flag: '--vending',
    intro: 'The gate required a tagged payment of at least 600 sats.',
    question: 'Did the payment carry the right tag?',
    condition: 'A single output must pay at least 600 sats to the specified script. The payment needs two confirmations and a 64-byte tag containing a claimant key and the statement digest. The gate also requires a private signature from the claimant.',
    event: 'Tagged payment confirmed',
    detail: 'The published self-payment spent funding output 1 in block 980,823. It reached two confirmations at 980,824. The replay checks the inclusion of the funding, payment and redemption transactions.',
    caveat: 'The publisher discarded the lock file. The proof check uses the supplied nonce words and cannot derive them from the header. The private claimant signature and exact proof witness remain unknown.',
    extra: out('https://mempool.space/tx/' + require('./vending.cjs').transactions.payment, 'Payment transaction')
  }
];

function hex(value) {
  assert.match(value, /^[0-9a-f]{64}$/);
  return value;
}
function transaction(file) {
  const t = read(file);
  assert.ok(Number.isSafeInteger(t.vout[0].value) && Number.isSafeInteger(t.status.block_height));
  return {id: hex(t.txid), value: t.vout[0].value, height: t.status.block_height};
}
for (const [i,d] of demos.entries()) {
  const prefix = i ? modes[i] + '/' : '';
  const output = run('verify.cjs',d.flag);
  assert(output.includes('signature PASS'));
  d.id = modes[i];
  d.spend = transaction(prefix + 'spend0');
  d.fund = transaction(prefix + 'fund0');
  const statement = read(prefix + 'data__' + d.id + '__statement.json');
  d.digest = hex(statement.digest.slice(2));
  d.program = hex(statement.program_vkey.slice(2));
  d.route = i ? 'Bitcoin → Bitcoin' : 'Ethereum → Bitcoin';
  d.number = '0' + (i+1);
}
const result = JSON.parse(run('payments.cjs', '--json'));
assert.equal(result.status, 'verified');
assert.equal(result.statementDigest, demos[2].digest);
assert.equal(result.tip, 980826);
assert.deepEqual(result.payments.map(p=>[p.height,p.sats,p.confirmations,p.reason]),[[980814,600,13,'TAG_LENGTH'],[980823,600,4,'MATCH']]);
const [early,late] = result.payments;
hex(early.tagHex);
assert.equal(late.tagHex, early.tagHex + result.statementDigest);
assert.equal(early.script, late.script);
assert.match(early.script,/^[a-f0-9]{44}$/);

const mark = `<svg width="38" height="34" viewBox="0 0 38 34" aria-hidden="true">${Array.from({length:7},(_,i)=>`<path d="M1 ${16+i/2} C10 ${-23+6*i}, 28 ${58-6*i}, 37 ${18-i/2}" fill="none" stroke="currentColor" stroke-width="1.6"/>`).join('')}</svg>`;
const github = `<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12 .8a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.14c-3.21.7-3.89-1.36-3.89-1.36-.52-1.34-1.28-1.7-1.28-1.7-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.77 2.7 1.26 3.36.96.11-.75.41-1.26.74-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.41-5.27 5.69.42.36.79 1.07.79 2.16v3.14c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .8Z"/></svg>`;
const bound = require('./claimant.cjs').replay();
const pages = new Map();
function page(id,title,body) {
  pages.set(id, `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<title>${title} · Taxis Verification</title>
<link rel="stylesheet" href="style.css">${id==='index'?'<link rel="stylesheet" href="learn.css">':''}<script defer src="site.js"></script></head>
<body><a class="skip" href="#main">Skip to content</a>
<header${id==='index'?' class="mast"':''}><div class="wrap top"><a class="brand" href="index.html">${mark}Taxis<span>Verification</span></a>
<nav aria-label="Main"><a href="explainer.html">Guide</a><a href="simulator.html">Simulator</a><a href="index.html#demos"${id==='index'?'':' aria-current="true"'}>Research</a></nav>
<a class="git" href="${repo}" target="_blank" rel="noopener noreferrer">${github} GitHub ${arrow}</a></div></header>
<main id="main">${id==='index'?'':'<p class="wrap newcomer">New to Taxis? <a href="explainer.html">Start with the guide</a> to see how a proof can unlock bitcoin.</p>'}${body}</main>
${id==='index'?'':`<nav class="wrap research-links" aria-label="Research tools">
<a href="index.html">Overview</a>
<a href="payments.html"${id==='payments'?' aria-current="page"':''}>Payment checker</a>
<a href="verify.html"${id==='verify'?' aria-current="page"':''}>Verify yourself</a>
</nav>`}
<footer class="wrap"><span>Independent research by ${out('https://github.com/dialethia','dialethia')}</span>
<span>Based on ${out('https://tacit.finance/taxis/','Tacit Taxis')} by z0r0z</span>
${out(repo+'/tree/'+revision,'Replay '+revision.slice(0,7))}</footer></body></html>
`);
}

const drawing = name => `<canvas data-art="${name}" aria-hidden="true"></canvas>`;
const badge = (label = 'Replay verified') => `<span class="badge"><span aria-hidden="true">✓</span> ${label}</span>`;
page('index','Overview',`<section class="learn" aria-labelledby="welcome"><div class="wrap gateway">
<div><div class="eyebrow">Independent Taxis research</div>
<h1 id="welcome">Bitcoin, unlocked<br>by conditions.</h1>
<p><a href="https://tacit.finance/taxis/" rel="noopener noreferrer">Taxis</a> is an experiment by <a href="https://tacit.finance/" rel="noopener noreferrer">Tacit</a> that lets you set a condition for spending bitcoin. Someone can unlock it by proving the condition was met on Bitcoin or Ethereum.</p>
<p>Imagine offering a bitcoin reward if a fundraiser on Ethereum reaches its goal. How could you pay it out when Bitcoin can’t read the fundraiser’s balance?</p>
<p class="byline">I’m dialethia. I checked the proofs and Bitcoin signatures from <a href="#demos">three demonstrations</a> by z0r0z.</p>
<div class="choices"><a class="action primary" href="explainer.html">Start the guide <span aria-hidden="true">→</span></a>
<a class="action" href="simulator.html">Try the simulator <span aria-hidden="true">→</span></a></div></div>
<img src="unlock.svg" alt="" width="540" height="376">
</div>
<section class="primer" aria-labelledby="mechanism"><div class="wrap">
<div class="eyebrow">Imaginary fundraiser · No money moves</div>
<h2 id="mechanism">The bitcoin stays on Bitcoin.</h2>
<p>The campaign wants to raise 75 ether (ETH), the currency of Ethereum. Try changing the balance to see how a proof connects the two networks.</p>
<fieldset><legend>Campaign balance</legend>
<input type="radio" id="met" name="balance" checked><label for="met">75 ETH</label>
<input type="radio" id="short" name="balance"><label for="short">74 ETH</label>
<ol class="flow" aria-live="polite" aria-atomic="true">
<li><span class="mono">01 / Condition</span><h3>Set the goal</h3><p>You set aside bitcoin and choose a rule. To unlock the reward, someone must show that the campaign held at least 75 ETH at a particular point in time.</p></li>
<li><span class="mono">02 / Proof</span><div class="yes"><h3>Prove the balance</h3><p>At 75 ETH, someone can make a digital proof that the campaign reached its goal. Taxis checks this proof outside Bitcoin.</p></div>
<div class="no"><h3>One ETH short</h3><p>A balance of 74 ETH falls below the goal. Nobody can make a valid proof that this snapshot shows at least 75 ETH.</p></div></li>
<li><span class="mono">03 / Bitcoin</span><div class="yes"><h3>✓ Payment possible</h3><p>The proof can unlock the key needed to sign a payment. Bitcoin checks the signature. It never sees the Ethereum balance.</p></div>
<div class="no"><h3>× Goal unmet</h3><p>This snapshot can’t unlock the reward. A proof made from an earlier qualifying balance could still work.</p></div></li>
</ol></fieldset>
<div class="refund-note">
<h3>Who checks that the fundraiser fell short?</h3>
<p><strong>Nobody has to.</strong> After a preset Bitcoin block, the refund key holder can sign to reclaim the unspent reward, even if the campaign met its goal. A claim can still win if it confirms first.</p>
<a href="explainer.html#claimant">Try the refund key</a>
</div>
<div class="potential"><h2>What could this enable?</h2>
<div><p>A buyer could put bitcoin in escrow until an Ethereum contract records delivery. A borrower could get bitcoin collateral back when a loan is repaid. A developer could offer a reward for a particular Bitcoin payment.</p>
<p>These are possible applications. Each needs a reliable record of the event, a way to identify who gets paid and a plan for refunds. A proof of what a contract recorded can’t tell you whether a parcel actually arrived.</p></div></div>
<h2>See it in action</h2>
<div class="paths">
<a href="explainer.html"><strong>Guide →</strong>See what actually happened when z0r0z tied 7,000 satoshis (small units of bitcoin) to the balance of Starfish, Tacit’s privacy pool on Ethereum.</a>
<a href="simulator.html"><strong>Simulator →</strong>Compare two Bitcoin payments for the same amount. Change one detail to see which payment qualifies.</a>
<a href="#demos"><strong>Research ↓</strong>Inspect the published proofs and Bitcoin transactions, then reproduce my checks.</a>
</div></div></section></section>
<section class="wrap" id="demos"><div class="heading"><div><div class="eyebrow"><i></i>Research archive · 19–21 Dec 2026</div><h2>Mainnet demonstrations</h2></div>
<a class="plain" href="verify.html">Verify the results yourself <span>→</span></a></div>
<div class="cards">${demos.map(d=>`<a class="card" href="${d.id}.html">
<div class="art">${drawing(d.id)}<span class="mono">${d.number} / ${d.type}</span>${badge()}</div>
<div class="summary"><h3>${d.name}<span>↗</span></h3><p>${d.intro}</p>
<div class="facts"><span>${d.route}</span><span>${num(d.fund.value)} sats locked</span></div></div></a>`).join('')}</div>
<p class="small"><a class="plain" href="https://x.com/z0r0zzz" rel="noopener noreferrer">z0r0z</a> reports opening the locks in the original demonstrations. I checked the published proofs and Bitcoin spend signatures without reopening the locks.</p>
<a class="banner experiment" href="claimant.html"><div><span class="eyebrow">Experimental · Bitcoin</span>
<h2>Two keys, <em>one output.</em></h2><p>How do a test lock key and a claimant’s key produce the address that received ${num(bound.locked)} sats?</p></div>
<span class="button">Explore the experiment →</span></a>
<a class="banner" href="payments.html"><div><span class="eyebrow">Payment checker</span>
<h2>Two payments, <em>one match.</em></h2><p>Compare the tags on two confirmed 600-sat payments to the same address.</p></div>
<span class="button">Compare payments →</span></a>
<section class="about"><h2>About this project</h2>
<p>I’m ${out('https://github.com/dialethia','dialethia')}. I’ve contributed to Tacit. For this independent project I checked the published proofs and Bitcoin spend signatures using the verification material supplied by ${out('https://x.com/z0r0zzz','z0r0z')}. Those checks can’t establish that the proof was the only way to obtain the signing key.</p>
<p>Read <a class="plain" href="verify.html">how I verified the examples</a> or explore ${out('https://tacit.finance/taxis/#build','Tacit’s builder resources')}.</p></section></section>`);

const back = '<a class="back" href="index.html#demos">← All demonstrations</a>';
const code = (label,value) => `<div class="code"><div><span>${label}</span><button type="button" data-copy>Copy</button></div><code>${value}</code></div>`;
const txLink = t => out('https://mempool.space/tx/' + t.id,'Block '+num(t.height));
for (const [i,d] of demos.entries()) {
  const next = demos[(i+1)%3];
  const gist = proofFiles + (i ? '77ee9193ca2f21527c8dc045e58193f2f335482e':'699aafe81ac1f76f5d20f88b210b19ab52a41535');
  page(d.id,d.name,`<div class="wrap inner">
    ${back}<div class="cover panel"><div><div class="eyebrow">${d.number} / ${d.route}</div>
    <h1>${d.name}</h1><p>${d.question}</p>${badge('December 2026 replay verified')}<div>Published proof and Bitcoin spend signature</div></div>${drawing(d.id)}</div>
    <div class="split"><section><h2>The condition</h2><p>${d.condition}</p>
    <h2>${d.observation ? 'Evidence timeline' : 'Transaction trail'}</h2><ol class="trail">
    <li><h3>${num(d.fund.value)} sats locked</h3><p>Output 0 funded a Taproot address reconstructed from the published lock metadata.</p>${txLink(d.fund)}</li>
    <li${d.observation ? ' class="observation"' : ''}>${d.observation ? '<span class="mono">Separate provider observation</span>' : ''}<h3>${d.event}</h3><p>${d.detail}</p>${d.extra}</li>
    <li><h3>${num(d.spend.value)} sats paid out</h3><p>The key-path spend paid a ${num(d.fund.value-d.spend.value)}-sat fee. The signature verified against the funded output.</p>${txLink(d.spend)}</li>
    </ol></section>
    <aside><h2>What was checked</h2>
    <details open><summary>Published proof</summary><p>The Groth16 proof verified against the published key. Changing each of the five public inputs separately caused verification to fail.</p></details>
    <details><summary>Lock header</summary><p>${i===2?'Unavailable. The publisher discarded the lock file after the demonstration.':'The first 272 bytes match the pinned header hash. The replay checked the statement seed, public inputs and derived nonce against that header.'}</p></details>
    <details><summary>Bitcoin spend</summary><p>The verifier reconstructed the transaction signing message and checked its Schnorr signature. This does not establish how the signer obtained the key.</p></details>
    <details><summary>Identifiers and sources</summary>${code('Statement digest',d.digest)}${code('Program identifier','0x'+d.program)}${code('Funding transaction',d.fund.id)}${code('Redemption transaction',d.spend.id)}
    <p>${out(gist,'Published artifacts')} · ${out(source+d.file,'Replay notes')}</p></details>
    <h3>Evidence limits</h3><p>${d.caveat}</p>
    <a class="button" href="verify.html#${d.id}">Reproduce this result →</a></aside></div>
    <div class="next">${back}<a class="plain" href="${next.id}.html">Next demo · ${next.name} →</a></div></div>`);
}

function half(label,value) {
  return `<div><h3>${label}</h3><div class="bytes" aria-label="${value || 'Absent'}">${(value ? value.match(/../g) : Array(32).fill('·')).map(x=>`<span>${x}</span>`).join('')}</div></div>`;
}
page('payments','Payment checker',`<div class="wrap inner">
<div class="eyebrow"><i></i> Payment checker / block 980,826</div>
<h1>Two payments, <em>one match.</em></h1>
<p class="intro">Both transactions sent 600 sats to the same Bitcoin address. Both reached the two confirmations required by Vending. Only one carried the full 64-byte tag.</p>
<div class="filters" hidden role="group" aria-label="Highlight tag bytes"><button type="button" aria-pressed="true" data-part="all">Full tags</button><button type="button" aria-pressed="false" data-part="shared">Shared bytes</button><button type="button" aria-pressed="false" data-part="digest">Digest</button></div>
<p id="hint" class="small" aria-live="polite">Each pair of hexadecimal digits represents one byte. Dots mark missing bytes.</p>
<div class="pair">${result.payments.map((p,i)=>`<article class="panel ${i?'yes':'no'}"><div class="heading"><h2>Payment ${i?'B':'A'}</h2><b>${i?'✓ Public match':'× Tag too short'}</b></div>
<p>Block ${num(p.height)} · ${p.confirmations} confirmations</p>
<div class="facts"><span>OP_RETURN payload</span><span>${p.tagBytes} / 64 bytes</span></div>
<div class="parts">${half('First 32 bytes',p.tagHex.slice(0,64))}${half(i?'Statement digest':'Missing digest',p.tagHex.slice(64))}</div>
<p>${i?'The first half is a valid public-key coordinate. The second matches the digest, a fingerprint of the lock’s statement.':'The tag ends after the first 32 bytes. No digest connects it to this statement.'}</p>
<details><summary>Transaction details</summary>${code('Transaction ID',hex(p.txid))}${code('Output 0 script',p.script)}${code('OP_RETURN script','6a'+p.tagBytes.toString(16)+p.tagHex)}${out('https://mempool.space/tx/'+p.txid,'Open transaction')}</details></article>`).join('')}</div>
<div class="reading"><h2>What the tags tell us</h2>
<p>Both start with the same 32 bytes. Payment A predates the funding of the Vending lock. It serves as a comparison, and we draw no conclusion about the sender’s intent.</p>
<p>The replay checks two historical transactions. A public match does not identify the private payment witness, prove control of a key or guarantee that anyone can redeem a lock today.</p>
<details><summary>How the comparison works</summary><p>Both transactions were checked against the same minimum amount, payment script, confirmation count and tag rules. For each transaction the replay checked two explorers’ Merkle paths against linked Bitcoin block headers. The published Vending proof and separate redemption signature also verified. The original lock header was unavailable.</p>${code('Expected digest',result.statementDigest)}</details>
<div class="actions"><a class="button" href="verify.html#payments">Run the checker →</a><a class="plain" href="vending.html">Vending demo →</a></div></div></div>`);

page('claimant','Claimant-bound output',`<div class="wrap inner">
${back}<div class="cover panel"><div><div class="eyebrow">Experimental · Bitcoin · 21 Dec 2026</div>
<h1>Two keys,<br><em>one output.</em></h1>
<p>A test key stood in for the lock key. The experiment used no Taxis proof.</p>
${badge('Address and signature verified')}</div>${drawing('claimant')}</div>
<div class="split"><section><h2>Follow the sats</h2><ol class="trail">
<li><h3>Combine two public keys</h3><p>The lock point and the claimant’s public key combine to form one internal key. A separate refund script also contributes to the final Bitcoin address.</p></li>
<li><h3>${num(bound.locked)} sats locked</h3><p>Output 0 paid the exact Taproot address reconstructed from the published data.</p>
${code('Funded address',bound.address)}${out('https://mempool.space/tx/'+bound.funding,'Funding transaction')}</li>
<li><h3>${num(bound.paid)} sats paid out</h3><p>One Bitcoin input spent the output with a single Schnorr signature. The difference of ${num(bound.locked-bound.paid)} sats paid the fee.</p>
${out('https://blockstream.info/tx/'+bound.spending,'Spend transaction')}</li></ol></section>
<aside><h2>What was checked</h2>
<details open><summary>Address reconstruction</summary><p>The checker rebuilt the refund script for block ${num(bound.refundHeight)}, derived the output key and compared the result with the funded script.</p>
${code('Internal key',bound.internal)}${code('Output key',bound.output)}</details>
<details><summary>Spend signature</summary><p>The signature verified against the output key and the transaction message. Changing the signature, input amount or verification key made the check fail.</p>
${code('Signature digest',bound.digest)}${code('Funding transaction',bound.funding)}${code('Spend transaction',bound.spending)}</details>
<h3>What remains unknown</h3><p>This replay did not compare the claimant’s public key with a Taxis proof statement. The signature alone cannot tell us who held each key. The author reports that single-key attempts failed. Those refusals are outside this replay. The refund script offers a separate spending path.</p>
<p>${out(proofFiles+'47ac43318d4f21972ef9557765ad03382c96031a#file-9-claimant-bound-md','Original experiment')} · ${out(source+'CLAIMANT.md','Replay notes')}</p>
<a class="button" href="verify.html#claimant">Reproduce this result →</a></aside></div></div>`);

page('verify','Verify yourself',`<div class="wrap inner reading"><div class="eyebrow"><i></i> Reproduction guide</div>
<h1>Verify <em>yourself.</em></h1>
<p class="intro">Run the checks that produced this snapshot. You’ll need Git, Node.js 20 or newer, npm and curl. No wallet or funds are needed.</p>
<section><h2>Set up the replay</h2><p>Use the pinned revision of the ${out(repo,'verification repository')}. Run each step from the same terminal.</p>
${code('Install once',`git clone ${repo}.git
cd taxis-verification
git checkout --detach ${revision}
npm ci --ignore-scripts`)}</section>
<p>The fetch commands download public files. Verification runs locally and should exit with code zero. A failed download leaves the evidence incomplete. Retry the fetch before interpreting the result.</p>
${[...demos,{id:'payments',name:'Payment checker',file:'PAYMENTS.md'}].map((d,i)=>`<section id="${d.id}"><h2>${d.name}</h2>
${code('Fetch online',[
'node fetch.cjs\nnode fetch.cjs --bitcoin',
'node fetch.cjs --tripwire',
'node fetch.cjs --vending',
'node fetch.cjs --vending\nnode fetch.cjs --tripwire\nnode fetch.cjs --payments'][i])}
${code('Check offline',i===3?'node payments.cjs\nnode --test payments.test.cjs\nnode report.cjs':'node verify.cjs '+d.flag)}
<p>${['Look for the proof, header, Taproot address and Bitcoin signature checks to pass. The exact Ethereum balance was observed separately.','Check the trigger at 980,835, second confirmation at 980,836 and redemption at 980,841.','Expect the unavailable-header notice, payment at 980,823 and redemption at 980,826.','Expect TAG_LENGTH for the first payment and MATCH for the second. Open the printed HTML path for the comparison.'][i]}</p>
<a class="plain" href="${d.id}.html">View result →</a> · ${out(source+d.file,'Technical notes')}</section>`).join('')}
<section id="claimant"><h2>Claimant-bound output</h2>
<p>This experiment uses two raw Bitcoin transactions and public keys bundled with the checker. After setup you can skip all fetch commands.</p>
${code('Check offline','node claimant.cjs\nnode --test claimant.test.cjs')}
<p>Compare the printed address and signature digest with the experiment. All seven tests should pass.</p>
<a class="plain" href="claimant.html">View experiment →</a> · ${out(source+'CLAIMANT.md','Technical notes')}</section>
<section><h2>Where the checks stop</h2><p>The replay uses the published program identifiers and verifier key. It does not generate proofs, open full locks, validate full chains or prove the signing key could only have come from the proof. These pages are historical snapshots. They do not run the verifier in your browser.</p></section></div>`);

for (const [id,html] of pages) writeFileSync(path.join(__dirname,'site',id+'.html'),html);
console.log('Wrote',pages.size,'pages from checked records.');
