// Drawings and two independent toy state machines. No cryptography, no requests, no storage.
'use strict';
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const {sin, cos, PI, min, max} = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const clamp = t => min(1, max(0, t));
const fmt = n => n.toLocaleString('en-US');

function el(parent, name, attrs = {}, text) {
  const node = document.createElementNS(NS, name);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
}
const curve = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
const sample = (n, f) => curve(Array.from({length: n + 1}, (_, i) => f(i / n)));
// Avoid repeat announcements while a slider moves within the same state.
const say = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const press = (btn, on) => btn.setAttribute('aria-pressed', String(on));
const markPreset = (name, value) => $$(`[data-${name}]`).forEach(btn => {
  const current = +btn.dataset[name] === value;
  if (current !== (btn.getAttribute('aria-current') === 'true')) btn.setAttribute('aria-current', String(current));
});

const N = 24;
const wide = i => 200 + (i - (N - 1) / 2) * 5;       // 24 strands
const five = i => 200 + (i - 2) * 14;                // 5 public inputs

/* ---------- opening thread ---------- */
{
  const svg = $('#hero-art');
  for (let i = 0; i < N; i++) {
    const g = i % 5;
    const color = ['#17122b', '#efedff', '#17122b'];
    const hero = $('.hero');
    const parts = color.map(c => el(svg, 'path', {class: 'l', stroke: c, 'vector-effect': 'non-scaling-stroke'}));
    const draw = () => {
      const h = hero.offsetHeight, a = $('.band.eth').offsetHeight / h * 900, b = a + $('.band.off').offsetHeight / h * 900;
      const x0 = 60 + (i - 11.5) * 4.8, x1 = 60 + (g - 2) * 15, end = lerp(b, 900, .5);
      const at = y => y < a ? lerp(x0, x1, ease(clamp((y - a * .45) / (a * .55)))) + 9 * sin(y / a * PI * 2 + i * .5) * (1 - y / a)
        : lerp(x1, 60, ease(clamp((y - a) / (b - a))));
      [[0, a], [a, b], [b, end]].forEach(([s, e], k) => parts[k].setAttribute('d', sample(50, t => { const y = lerp(s, e, t); return [at(y), y]; })));
      parts[2].style.strokeWidth = '4px';
    };
    parts.forEach((p, k) => { p.style.stroke = color[k]; });
    draw();
    new ResizeObserver(draw).observe(hero);
  }
}

/* ---------- desktop tails join one chapter's drawing to the next ---------- */
for (const art of $$('.art[data-in]')) {
  const tail = (count, cls) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 400 10');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'tail ' + cls);
    svg.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const x = count === 24 ? wide(i) : count === 5 ? five(i) : 200;
      const line = el(svg, 'path', {class: 'l', d: `M${x} 0V10`, 'vector-effect': 'non-scaling-stroke'});
      if (count <= 5) line.style.strokeWidth = '4px';
    }
    return svg;
  };
  art.prepend(tail(+art.dataset.in, 'top'));
  art.append(tail(+art.dataset.out, 'bottom'));
}
const tails = id => $$(`#${id} .tail`);
const ghost = (nodes, on) => nodes.forEach(n => $$('path', n).forEach(p => p.classList.toggle('ghost', on)));

/* ---------- demo 1 state ---------- */
const start = () => ({eth: 76.24, proof: false, busy: false, altered: -1, checked: '', passed: false, open: false, tried: false, signed: false});
let s = start();
let frame = 0;
const met = () => s.eth >= 75;

/* pool drawing: a basin with an outlet at 75 */
const pool = (() => {
  const svg = $('#art-pool');
  const yOf = v => 350 - (v - 70) * 30;
  const X0 = 20, X1 = 262;
  const water = Array.from({length: 46}, () => el(svg, 'path', {class: 'l'}));
  el(svg, 'path', {class: 'heavy', d: `M${X0 - 2} 30V352H${X1 + 2}V203M${X1 + 2} 162V30`});
  el(svg, 'path', {class: 'heavy', d: `M${X0 - 14} 200H${X1 + 2}`, 'stroke-dasharray': '14 7'});
  el(svg, 'text', {x: X1 + 16, y: 152}, 'Outlet at 75');
  const out = el(svg, 'g');
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1), y = lerp(166, 198, k), r = lerp(362, 292, k), x = wide(N - 1 - i);
    el(out, 'path', {class: 'l draw', pathLength: 1, d: `M${X1 + 4} ${y}H${r - 24}Q${r} ${y} ${r} ${y + 24}V${lerp(352, 330, k)}C${r} 395 ${x} 368 ${x} 420`});
  }
  return () => {
    const top = yOf(s.eth);
    water.forEach((p, i) => {
      const y = 346 - i * 7;
      const show = y > top;
      p.style.display = show ? '' : 'none';
      if (show) {
        const amp = max(0, 5 - (y - top) * .07);
        p.setAttribute('d', sample(28, t => [lerp(X0 + 3, X1 - 3, t), y + amp * sin(t * PI * 4 + i * .45)]));
      }
    });
    out.classList.toggle('on', met());
    ghost(tails('pool').slice(1), !met());
  };
})();

/* proof drawing: strands twist into a rope and leave as five */
const proof = (() => {
  const svg = $('#art-proof');
  const strands = Array.from({length: N}, () => el(svg, 'path', {class: 'l'}));
  const outs = Array.from({length: 5}, () => el(svg, 'path', {class: 'heavy'}));
  const gauge = el(svg, 'g', {class: 'gauge'});
  el(gauge, 'path', {class: 'fill', 'fill-rule': 'evenodd',
    d: 'M92 318H308V362H92Z' + [0, 1, 2, 3, 4].map(i => `M${five(i) * 1 + (i - 2) * 20 - 9} 318h18v44h-18z`).join('')});
  const verdict = el(gauge, 'text', {x: 318, y: 346});
  const xAt = i => five(i) + (i - 2) * 20;
  return t => {
    const has = t > 0;
    strands.forEach((p, i) => {
      const phi = i / N * PI * 2, end = has ? 292 : 130 + 62 * (.5 + .5 * sin(i * 2.4));
      p.setAttribute('d', sample(90, u => {
        const y = u * end, w = ease(clamp(y / 70)) , r = lerp(58, 58 - 26 * t, clamp(y / 230));
        const rope = 200 + r * sin(phi + t * 9 * clamp((y - 40) / 220));
        const loose = wide(i) + (i - 11.5) * 3.2 * w * w + 6 * w * sin(y / 24 + i);
        const mid = lerp(wide(i), lerp(loose, rope, ease(clamp(t * 1.6))), w);
        return [lerp(mid, xAt(i % 5), ease(clamp((y - 225) / 67)) * t), y];
      }));
      p.style.opacity = has && t < 1 ? .6 + .4 * t : 1;
    });
    outs.forEach((p, i) => {
      const x = xAt(i), bad = s.altered === i;
      p.setAttribute('d', bad
        ? `M${x} 288C${x} 312 ${x + 17} 312 ${x + 17} 340S${five(i)} 380 ${five(i)} 420`
        : `M${x} 288V362C${x} 395 ${five(i)} 385 ${five(i)} 420`);
      p.style.display = t >= 1 ? '' : 'none';
      p.style.stroke = bad ? '#ff9838' : '';
    });
    gauge.classList.toggle('in', !!s.checked);
    gauge.dataset.result = s.checked;
    verdict.textContent = s.checked === 'fail' ? '× Fail' : s.checked === 'pass' ? '✓ Pass' : '';
    ghost(tails('proof').slice(1), !s.proof);
    ghost(tails('proof').slice(0, 1), !met());
  };
})();

/* lock drawing: slots line up only for an accepting proof */
const lock = (() => {
  const svg = $('#art-lock');
  const inputs = Array.from({length: 5}, (_, i) => el(svg, 'path', {class: 'l'}));
  const rings = [42, 65, 88, 111, 134, 157].map((r0, k) => {
    const g = el(svg, 'g', {class: 'ring'});
    for (let j = 0; j < 5; j++) {
      const r = r0 + j * 3.9, C = 2 * PI * r, gap = 78 - k * 2;
      const c = el(g, 'circle', {class: 'l', cx: 200, cy: 210, r, 'stroke-dasharray': `${C / 2 - gap} ${gap}`, 'stroke-dashoffset': C / 4 - gap / 2});
      c.style.strokeWidth = j === 0 || j === 4 ? '2.6' : '1.3';
    }
    g.style.transitionDuration = 0.7 + k * .13 + 's';
    return g;
  });
  const core = el(svg, 'circle', {cx: 200, cy: 210, r: 15, class: 'bead'});
  const out = el(svg, 'path', {class: 'heavy draw', pathLength: 1, d: 'M200 225V420'});
  const turn = [62, -48, 95, 38, -72, 54];
  return () => {
    svg.classList.toggle('on', s.open);
    rings.forEach((g, k) => { g.style.transform = `rotate(${s.open ? 0 : turn[k]}deg)`; });
    inputs.forEach((p, i) => {
      const x = five(i);
      p.setAttribute('d', s.open ? `M${x} 0V120C${x} 165 200 165 200 196` : `M${x} 0V${s.proof ? 30 : 18}`);
      p.style.strokeWidth = s.proof ? '4' : '1.5';
      p.classList.toggle('ghost', !s.proof);
    });
    core.style.fill = s.open ? '#ff9838' : '';
    out.style.stroke = '#ff9838';
    ghost(tails('lock').slice(0, 1), !s.proof);
    ghost(tails('lock').slice(1), !s.open);
  };
})();

/* bitcoin drawing: one thread, 64 beads */
const btc = (() => {
  const svg = $('#art-btc');
  const at = n => { const r = n >> 3, c = n % 8; return [200 + ((r % 2 ? 7 - c : c) - 3.5) * 42, 88 + r * 42]; };
  const pts = Array.from({length: 64}, (_, n) => at(n));
  const path = `M200 0C200 60 ${pts[0][0]} 20 ${pts[0][0]} 88` + curve(pts).replace('M', 'L');
  el(svg, 'path', {class: 'l ghost', d: path});
  const thread = el(svg, 'path', {class: 'heavy draw', pathLength: 1, d: path});
  thread.style.transitionDuration = '1.3s';
  pts.forEach(([cx, cy], n) => {
    const b = el(svg, 'circle', {class: 'bead', cx, cy, r: 12});
    b.style.transitionDelay = (.15 + n * .017) + 's';
  });
  return () => { svg.classList.toggle('on', s.signed); ghost(tails('bitcoin').slice(0, 1), !s.open); };
})();

/* ---------- demo 1 words ---------- */
const eth = $('#eth');
function render(progress) {
  const ok = met(), name = s.altered >= 0 ? $$('[data-alter]')[s.altered].textContent.toLowerCase() : '';
  eth.value = s.eth;
  eth.setAttribute('aria-valuetext', `${s.eth.toFixed(2)} ETH, condition ${ok ? 'met' : 'not met'}`);
  say($('#eth-out'), s.eth.toFixed(2) + ' ETH');
  markPreset('eth', s.eth);
  const restart = s.restarted && !s.proof && !s.busy ? 'New simulation. ' : '';
  $('#pool-status').dataset.result = ok ? 'pass' : 'fail';
  $('#to-proof').hidden = !ok;
  say($('#pool-status'), restart + (ok ? 'Target reached. A proof can unlock the key to claim the reward.'
    : 'Below 75 ETH. This snapshot can’t unlock the reward or trigger a refund.'));

  $('#prove').setAttribute('aria-disabled', String(!ok || s.busy || s.proof));
  say($('#prove-status'), s.busy ? 'Working through the evidence…' : s.passed ? 'Proof generated.' : s.proof ? 'Proof ready. Now check it against the original values.' : ok ? 'No proof yet. Generate one above.' : 'This snapshot falls short. Try 75 ETH or more in step 1. A refund needs no proof of failure.');
  $$('[data-alter]').forEach((b, i) => press(b, s.altered === i));
  $('#check').setAttribute('aria-disabled', String(!s.proof || s.passed));
  $('#challenge').hidden = !s.passed;
  $('#to-lock').hidden = s.checked !== 'pass';
  $('#after-recheck').hidden = !(s.rechecked && s.checked === 'pass');
  $('#to-bitcoin').hidden = !s.open;
  // Keep only the latest result highlighted while trying alternative inputs.
  const original = s.checked === 'pass' && !s.rechecked;
  $('#check-status').dataset.result = original ? 'pass' : '';
  $('#retry-status').dataset.result = original ? '' : s.checked;
  say($('#check-status'), original ? 'Pass. The proof matches the five original values.'
    : s.passed ? 'The original proof matched all five values.'
    : s.proof ? 'Ready to check.' : 'Generate a proof first.');
  say($('#retry-status'), s.checked === 'fail' ? `Fail. The proof doesn’t match the changed ${name}. Select it again to restore it, then recheck.`
    : s.altered >= 0 ? `You changed the ${name}. Check again to see what happens.`
    : s.checked === 'pass' ? (s.rechecked ? 'Pass. The original values match again.' : '') : 'Original values restored. Check again to continue.');

  $('#open').setAttribute('aria-disabled', String(s.open || !s.checked));
  $('#lock-status').dataset.result = s.open ? 'pass' : s.tried && s.checked === 'fail' ? 'fail' : '';
  say($('#lock-status'), s.open ? 'Open. You have the simulated key to spend the 7,000 sats.'
    : !s.proof ? 'Closed. It needs a proof.'
    : !s.passed ? 'Closed. Check the original proof in step 2 first.'
    : s.altered >= 0 ? (s.tried ? `It stays closed. Restore the ${name} in the proof step.` : 'Closed. One of the inputs has been altered.')
    : s.checked !== 'pass' ? 'Closed. Recheck the original values in step 2.' : 'Closed. Try your verified proof.');

  $('#sign').setAttribute('aria-disabled', String(!s.open || s.signed));
  $('#sign-status').dataset.result = s.signed ? 'pass' : '';
  say($('#sign-status'), s.signed ? 'Signed. The payment carries a Bitcoin signature with no Ethereum balance attached.' : s.open ? 'Key ready. Sign the payment to see what Bitcoin receives.' : 'No key to sign with. The lock is closed.');

  const done = {pool: ok, proof: s.proof, lock: s.open, bitcoin: s.signed};
  const words = {pool: ['condition not met', 'condition met'], proof: ['no proof yet', 'proof made'], lock: ['closed', 'open'], bitcoin: ['not signed', 'signed']};
  for (const k in done) {
    const n = $(`[data-state=${k}]`);
    say(n, ', ' + words[k][+done[k]]);
    n.parentNode.classList.toggle('done', done[k]);
  }
  pool(); proof(progress ?? +s.proof); lock(); btc();
}

function setEth(v, force = false) {
  if (!force && v === s.eth) return;
  // A different balance is a different hypothetical, so later steps start again.
  cancelAnimationFrame(frame);
  s = {...start(), eth: v, restarted: true};
  render();
}
eth.addEventListener('input', () => setEth(+eth.value));
$$('[data-eth]').forEach(b => b.addEventListener('click', () => setEth(+b.dataset.eth)));

$('#prove').addEventListener('click', () => {
  if (!met() || s.busy || s.proof) return;
  const finish = () => { s.busy = false; s.proof = true; render(); };
  if (calm.matches) return finish();
  s.busy = true;
  s.tried = false;
  render(0);
  const t0 = performance.now();
  const step = now => {
    const t = clamp((now - t0) / 2400);
    if (t >= 1) return finish();
    proof(max(.001, ease(t)));
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
});
$$('[data-alter]').forEach((b, i) => b.addEventListener('click', () => {
  if (!s.passed) return;
  s.altered = s.altered === i ? -1 : i;
  s.checked = '';
  s.open = s.signed = s.tried = false;
  render();
}));
$('#check').addEventListener('click', () => {
  if (!s.proof || s.passed) return;
  s.passed = true;
  s.checked = 'pass';
  render();
});
$('#recheck').addEventListener('click', () => {
  if (!s.passed) return;
  s.rechecked = true;
  s.checked = s.altered < 0 ? 'pass' : 'fail';
  render();
});
$('#open').addEventListener('click', () => {
  if (s.open || !s.passed || !s.checked) return;
  s.tried = true;
  s.open = s.proof && s.altered < 0;
  render();
});
$('#sign').addEventListener('click', () => { if (s.open && !s.signed) { s.signed = true; render(); } });
$('#reset').addEventListener('click', () => {
  setEth(start().eth, true);
  $('#pool').focus({preventScroll: true});
  $('#pool').scrollIntoView();
});

/* questions about the recorded transaction, independent of the simulation */
const answers = {
  valid: 'Yes. This is the question Bitcoin asks, and these 64 bytes answer it.',
  pool: 'It doesn’t say. There’s no Ethereum address or balance in the transaction.',
  proof: 'It doesn’t say. The proof isn’t in the transaction, and Bitcoin never checked one.',
  who: 'It doesn’t say. A valid signature shows the signer could spend, not how they got the key.',
};
$('.ask').hidden = false;
$$('[data-ask]').forEach(b => b.addEventListener('click', () => {
  $$('[data-ask]').forEach(o => press(o, o === b));
  say($('#ask-status'), answers[b.dataset.ask]);
  $('#bytes').classList.toggle('lit', b.dataset.ask === 'valid');
}));

/* ---------- demo 2: separate state, never reads demo 1 ---------- */
const REFUND = 982150; // locktime in the script; first eligible block is REFUND + 1
const fresh = () => ({lock: false, claimant: false, refund: false, height: 981053});
let c = fresh();
const claim = (() => {
  const svg = $('#art-claim');
  const bundle = f => Array.from({length: 7}, (_, i) => el(svg, 'path', {class: 'l claimline', d: f(i - 3)}));
  const spread = 4.2;
  const parts = {
    lock: bundle(j => `M${70 + j * spread} 34V80C${70 + j * spread} 145 ${140 + j * spread} 120 ${140 + j * spread} 172`),
    claimant: bundle(j => `M${210 + j * spread} 34V80C${210 + j * spread} 145 ${140 - j * spread} 120 ${140 - j * spread} 172`),
    refund: bundle(j => `M${330 + j * spread} 34V172`),
  };
  const joined = Array.from({length: 14}, (_, i) => el(svg, 'path', {class: 'l draw', pathLength: 1,
    d: sample(60, t => [140 + 14 * cos(i / 14 * PI * 2 + t * 7), 172 + t * 98])}));
  const waited = Array.from({length: 7}, (_, i) => el(svg, 'path', {class: 'l draw', pathLength: 1, d: `M${330 + (i - 3) * spread} 172V270`}));
  const label = (x, y, t) => el(svg, 'text', {x, y, 'text-anchor': 'middle'}, t);
  label(70, 20, 'Lock (test)'); label(210, 20, 'Claimant'); label(330, 20, 'Refund');
  // clock on the refund side
  const clock = el(svg, 'g');
  el(clock, 'circle', {class: 'heavy', cx: 330, cy: 196, r: 25}).style.fill = 'var(--bg)';
  const hand = el(clock, 'path', {class: 'heavy', d: 'M330 196V179'});
  hand.style.transformOrigin = '330px 196px';
  // gates
  const gate = x => {
    el(svg, 'path', {class: 'heavy', d: `M${x - 52} 262V298M${x + 52} 262V298`});
    return [-1, 1].map(d => el(svg, 'rect', {class: 'fill gate', x: d < 0 ? x - 50 : x + 1, y: 272, width: 49, height: 16}));
  };
  const main = gate(140), back = gate(330);
  const wall = el(svg, 'path', {class: 'heavy', d: 'M10 280H88M192 280H278M382 280H396'});
  wall.style.strokeWidth = '8';
  const exitA = el(svg, 'path', {class: 'heavy draw', pathLength: 1, d: 'M140 270V318C140 350 200 330 200 362'});
  const exitB = el(svg, 'path', {class: 'heavy draw', pathLength: 1, d: 'M330 270V312C330 350 200 325 200 362'});
  const coin = el(svg, 'circle', {class: 'bead', cx: 200, cy: 380, r: 18});
  const coinText = el(svg, 'text', {x: 230, y: 386});
  return (a, b) => {
    for (const k in parts) parts[k].forEach(p => p.classList.toggle('ghost', !c[k]));
    joined.forEach(p => p.classList.toggle('on', a));
    waited.forEach(p => p.classList.toggle('on', b));
    hand.style.transform = `rotate(${clamp((c.height - 981053) / (REFUND + 1 - 981053)) * 360}deg)`;
    const swing = (pair, open) => pair.forEach((r, i) => { r.style.transform = open ? `translateX(${i ? 34 : -34}px)` : ''; });
    swing(main, a); swing(back, b);
    exitA.classList.toggle('on', a); exitB.classList.toggle('on', b);
    coin.style.fill = a || b ? 'currentColor' : '';
    coinText.textContent = a || b ? 'Coins can move' : 'Coins stay put';
  };
})();
const height = $('#height');
function renderClaim() {
  const a = c.lock && c.claimant, due = c.height > REFUND, b = c.refund && due;
  height.value = c.height;
  height.setAttribute('aria-valuetext', `Block ${fmt(c.height)}, ${due ? 'refund height reached' : 'too early for a refund'}`);
  say($('#height-out'), fmt(c.height));
  markPreset('height', c.height);
  $$('[data-key]').forEach(k => press(k, c[k.dataset.key]));
  let text;
  if (a && b) text = 'Both paths are open. Whichever spend confirms first takes the coins.';
  else if (b) text = 'The refund path is open. Only the refund key holder needs to sign. No proof of failure is needed.';
  else if (c.refund) text = (a ? 'The main path is open.' : 'Neither path is open.') +
    ` It’s too early for the refund. Try block ${fmt(REFUND + 1)}.`;
  else if (a) text = 'The main path is open. Together, the two keys make one ordinary signature.';
  else if (c.lock || c.claimant) text = `Neither path is open. The ${c.lock ? 'lock' : 'claimant'} key can’t do it alone.`;
  else text = 'Neither path is open. You hold no keys.';
  if (due && !c.refund) text += ' The block height alone pays nothing. Try the refund key.';
  say($('#claim-status'), text);
  claim(a, b);
}
height.addEventListener('input', () => { c.height = +height.value; renderClaim(); });
$$('[data-height]').forEach(b => b.addEventListener('click', () => { c.height = +b.dataset.height; renderClaim(); }));
$$('[data-key]').forEach(b => b.addEventListener('click', () => { c[b.dataset.key] = !c[b.dataset.key]; renderClaim(); }));
$('#reset-claim').addEventListener('click', () => { c = fresh(); renderClaim(); });

/* ---------- rail ---------- */
const links = $$('.rail a');
const watch = new IntersectionObserver(entries => entries.forEach(e => {
  const a = links.find(l => l.hash === '#' + e.target.id);
  if (e.isIntersecting) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
}), {rootMargin: '-45% 0px -54.9% 0px'});
links.forEach(link => watch.observe($(link.hash)));

addEventListener('pageshow', () => { render(s.busy ? 0 : undefined); renderClaim(); });
render();
renderClaim();
})();
