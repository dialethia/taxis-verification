'use strict';

// Each choice pairs its display label with a reason when it fails a public check.
const confirmations = ['Confirmations', {
  one: ['1', 'One confirmation is too early. The minimum is two.'],
  two: ['2'], four: ['4'], thirteen: ['13']
}];
const vending = {
  name: 'Vending',
  rule: 'At least 600 sats must reach the right address in one output. The payment needs two confirmations and one 64-byte tag containing the claimant’s key and a fingerprint of the rule (the digest).',
  match: 'One output pays enough to the right destination, the tag identifies this rule and the payment has at least two confirmations.',
  fields: {
    amount: ['Payment', {
      short: ['599 sats', '599 sats falls one sat short.'],
      exact: ['600 sats'], extra: ['601 sats'],
      split: ['300 + 300 sats', 'The total is 600 sats, but neither output alone reaches 600.']
    }],
    script: ['Destination', {
      correct: ['Specified destination'],
      wrong: ['Different destination', 'The output pays a different destination.']
    }],
    tag: ['Payment tag', {
      short: ['Key only · 32 bytes', 'The 32-byte tag lacks the digest. More confirmations cannot add it.'],
      correct: ['Key + digest · 64 bytes'],
      wrong: ['Key + wrong digest', 'The digest identifies a different rule.'],
      none: ['No tag', 'The required tag is missing.'],
      duplicate: ['Two tags', 'The rule requires exactly one tag.']
    }],
    confirmations
  }
};
const tripwire = {
  name: 'Tripwire',
  rule: 'A coin is a specific output of a transaction. For this reward, a transaction must spend output 2 of the transaction shown at block 980814. The spend needs two confirmations.',
  match: 'The spend uses the specified transaction and output number, and has at least two confirmations.',
  fields: {
    event: ['Event', {
      created: ['Create a coin', 'Creating the output leaves it available to spend. The rule requires a spend.'],
      spent: ['Spend a coin']
    }],
    origin: ['Origin transaction', {
      correct: ['Specified transaction'],
      wrong: ['Another transaction', 'The coin comes from a different transaction.']
    }],
    output: ['Output number', {
      sibling: ['Output 0', 'Output 0 is a different coin. The rule names output 2.'],
      correct: ['Output 2']
    }],
    confirmations
  }
};

const historyRows = [
  [980814, vending, 'First payment · 13 confirmations', 'Try adding the digest. Will the same amount count?', ['exact','correct','short','thirteen']],
  [980814, tripwire, 'Coin created · 738 sats', 'Try adding confirmations. Is creation enough?', ['created','correct','correct','one']],
  [980823, vending, 'Second payment · 4 confirmations', 'Try splitting 600 sats between two outputs. Does the total count?', ['exact','correct','correct','four']],
  [980835, tripwire, 'Coin spent · 1 confirmation', 'Try a second confirmation. What changes?', ['spent','correct','correct','one']],
  [980836, tripwire, 'Same spend · 2 confirmations', 'Try output 0. Does the transaction alone identify the coin?', ['spent','correct','correct','two']]
];
const labels = {pass:'✓ Public match', fail:'× Mismatch', unknown:'? Insufficient evidence'};
const consequences = {
  pass: 'A public match alone doesn’t pay out the reward.',
  fail: 'A mismatch doesn’t trigger a refund.',
  unknown: 'Missing evidence doesn’t prove failure or trigger a refund.'
};
const byId = id => document.getElementById(id);

function evaluate(model, values) {
  const failures = [], missing = [];
  Object.values(model.fields).forEach(([label, options], i) => {
    // Confirmations of creation tell us nothing about a later spend.
    if (model === tripwire && values[0] === 'created' && options === confirmations[1]) return;
    const choice = options[values[i]];
    if (!choice) missing.push(label);
    else if (choice[1]) failures.push(choice[1]);
  });
  // One known mismatch is decisive even when another fact is unavailable.
  if (failures.length) return ['fail', failures.join(' ')];
  if (missing.length) return ['unknown', 'Missing evidence for ' + missing.join(', ') + '. A match cannot be established.'];
  return ['pass', model.match];
}

function show(index, focus = true) {
  const [block, model, , challenge, original] = historyRows[index];
  [...byId('timeline').querySelectorAll('button')].forEach((button, i) =>
    button.setAttribute('aria-pressed', String(i === index)));
  const timeline = byId('timeline');
  const chosen = timeline.children[index];
  for (const [id, delta] of [['prev', -1], ['next', 1]]) {
    const button = byId(id);
    const target = index + delta;
    button.disabled = !historyRows[target];
    button.onclick = () => {
      if (button.disabled) return;
      show(target, false);
      if (button.disabled) byId(delta > 0 ? 'prev' : 'next').focus();
    };
  }
  if (timeline.scrollWidth > timeline.clientWidth) {
    timeline.scrollLeft += chosen.getBoundingClientRect().left - timeline.getBoundingClientRect().left
      - (timeline.clientWidth - chosen.offsetWidth) / 2;
  }
  byId('example').textContent = model.name + ' · Block ' + block;
  byId('rule').textContent = model.rule;
  byId('challenge').textContent = challenge;
  const controls = byId('controls');
  controls.replaceChildren();
  const selects = Object.entries(model.fields).map(([id, [name, options]], i) => {
    const label = document.createElement('label');
    label.textContent = name;
    const select = document.createElement('select');
    select.id = id;
    for (const [key, [text]] of Object.entries(options)) select.add(new Option(text, key));
    select.add(new Option('Unknown', 'unknown'));
    select.value = original[i];
    label.append(select);
    controls.append(label);
    return select;
  });
  function update() {
    const values = selects.map(select => select.value);
    const edited = values.some((value, i) => value !== original[i]);
    const [state, reason] = evaluate(model, values);
    byId('mode').dataset.edited = String(edited);
    byId('mode').textContent = edited ? 'What if?' : 'On record';
    byId('result').dataset.state = state;
    byId('outcome').textContent = (edited ? 'What if · ' : 'On record · ') + labels[state];
    byId('reason').textContent = reason;
    byId('consequence').textContent = consequences[state];
  }
  controls.onchange = update;
  byId('reset').onclick = () => show(index);
  update();
  if (focus) {
    byId('desk').focus();
    byId('desk').scrollIntoView({block:'start'});
  }
}

historyRows.forEach(([block, model, title, , original], i) => {
  const item = document.createElement('li');
  const button = document.createElement('button');
  const stamp = document.createElement('span');
  stamp.className = 'mono';
  stamp.textContent = block + ' · ' + model.name;
  const verdict = document.createElement('span');
  verdict.className = 'verdict';
  const [state] = evaluate(model, original);
  verdict.dataset.state = state;
  verdict.textContent = labels[state];
  button.append(stamp, title, verdict);
  button.onclick = () => show(i);
  item.append(button);
  byId('timeline').append(item);
});
document.querySelector('.lab').hidden = false;
// Start with the matching payment so the reader can change one fact at a time.
show(2, false);
