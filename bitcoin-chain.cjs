// Strict, demo-specific serialization. Every count and script fits one byte.
const assert = require("node:assert/strict");
const cat = Buffer.concat;
function hex(s, length) {
  assert.equal(typeof s, "string");
  const bytes = Buffer.from(s, "hex");
  assert.equal(bytes.toString("hex"), s);
  if (length !== undefined) assert.equal(bytes.length, length);
  return bytes;
}
const reverse = (s) => hex(s, 32).reverse();
function uint(n, size = 4) {
  assert(Number.isSafeInteger(n) && n >= 0 && BigInt(n) < (1n << BigInt(8 * size)));
  return hex(n.toString(16).padStart(size * 2, "0")).reverse();
}
function count(list) {
  assert(list.length < 253);
  return uint(list.length, 1);
}
const sized = (bytes) => cat([count(bytes), bytes]);
const outpoint = (v) => cat([reverse(v.txid), uint(v.vout)]);
const payment = (o) => cat([uint(o.value, 8), sized(hex(o.scriptpubkey))]);
function serialize(t) {
  return cat([
    uint(t.version), count(t.vin),
    ...t.vin.map((v) => cat([outpoint(v), sized(hex(v.scriptsig)), uint(v.sequence)])),
    count(t.vout), ...t.vout.map(payment), uint(t.locktime),
  ]);
}

// Evaluate public payment terms independently of which fixture supplied the outputs.
function paymentReason(outputs, stmt, digest, sn, confirmations) {
  const price = Number(stmt.readBigUInt64LE(65));
  const script = stmt.subarray(74, 96).toString("hex");
  if (confirmations < stmt.readUInt16LE(96)) return "CONFIRMATIONS";
  if (!outputs.some((o) => o.scriptpubkey === script && o.value >= price)) return "PAYMENT";
  const tags = outputs.filter((o) => o.scriptpubkey.startsWith("6a"));
  if (tags.length !== 1) return "TAG_COUNT";
  const tag = hex(tags[0].scriptpubkey);
  if (tag.length !== 66) return "TAG_LENGTH";
  if (tag[1] !== 0x40) return "TAG_PUSH";
  if (!tag.subarray(34).equals(digest)) return "DIGEST";
  // Only the public x-coordinate can be checked here. The signature is private.
  try {
    sn.utils.lift_x(BigInt("0x" + tag.subarray(2, 34).toString("hex")));
  } catch {
    return "CLAIMANT";
  }
  return "MATCH";
}

function checkVendingPayment(tx, stmt, digest, sn, confirmations) {
  const script = stmt.subarray(74, 96).toString("hex");
  function check(outputs) {
    assert.equal(paymentReason(outputs, stmt, digest, sn, confirmations), "MATCH");
  }
  check(tx.vout);
  const [paid, tag] = tx.vout;
  assert.equal(paid.value, 600);
  assert.equal(paid.scriptpubkey, script);
  assert.equal(tag.value, 0);
  const short = { ...paid, value: 599 };
  const alter = (scriptpubkey) => ({ ...tag, scriptpubkey });
  check([{ ...paid, value: 601 }, tag]);
  assert.throws(() => check([short, tag]), /PAYMENT/);
  assert.throws(() => check([short, short, tag]), /PAYMENT/);
  assert.throws(() => check([{ ...paid, scriptpubkey: "00" }, tag]), /PAYMENT/);
  assert.throws(() => check([paid]), /TAG_COUNT/);
  assert.throws(() => check([paid, tag, tag]), /TAG_COUNT/);
  assert.throws(() => check([paid, alter("6a4c" + tag.scriptpubkey.slice(4))]), /TAG_PUSH/);
  assert.throws(() => check([paid, alter("6a40" + "ff".repeat(32) + digest.toString("hex"))]), /CLAIMANT/);
  assert.throws(() => check([paid, alter(tag.scriptpubkey.slice(0, 68) + "00".repeat(32))]), /DIGEST/);
}

function chainEvidence({ demo, stmt, json, sha }) {
  const vending = demo.name === "vending";
  const double = (bytes) => sha(sha(bytes));
  const blocks = new Map();
  for (const top of demo.batches)
    for (const b of json("blocks" + top)) {
      assert(!blocks.has(b.height), "duplicate block");
      blocks.set(b.height, b);
    }

  const checkpoint = stmt.readUInt32LE(25);
  const inclusion = vending ? 980823 : 980835;
  const minimum = stmt.readUInt16LE(vending ? 96 : 101);
  function checkHeaders(tip) {
    assert(tip - inclusion + 1 >= minimum, "too few confirmations");
    assert.equal(Math.floor(tip / 2016), Math.floor(checkpoint / 2016));
    let prev = stmt.subarray(29, 61);
    for (let height = checkpoint + 1; height <= tip; height++) {
      const b = blocks.get(height);
      assert.deepEqual(reverse(b.previousblockhash), prev);
      assert.equal(b.bits, stmt.readUInt32LE(61));
      prev = double(cat([
        uint(b.version), prev, reverse(b.merkle_root),
        uint(b.timestamp), uint(b.bits), uint(b.nonce),
      ]));
      assert.deepEqual(reverse(b.id), prev);
      // For the pinned compact bits 0x17021709 only.
      assert(BigInt("0x" + b.id) <= (0x21709n << 160n));
    }
    assert.equal(blocks.get(inclusion + 1).id, vending
      ? "00000000000000000000668c012bf82479d5fd0f2bb2825e7ba94dbee62935ed"
      : "000000000000000000011dffeb5b104e0c846840300acd6347d157a426836308");
  }
  checkHeaders(inclusion + 1);
  if (vending) checkHeaders(980826); // Also authenticate the redemption block.
  assert.throws(() => checkHeaders(inclusion), /too few confirmations/);
  function checkBranch(id, proof, height, position) {
    assert.equal(proof.block_height, height);
    assert.equal(proof.pos, position);
    assert.equal(proof.merkle.length, vending ? 12 : 13);
    let node = reverse(id), pos = proof.pos;
    for (const sibling of proof.merkle) {
      const other = reverse(sibling);
      node = double(cat(pos % 2 ? [other, node] : [node, other]));
      pos >>= 1;
    }
    assert(node.equals(reverse(blocks.get(height).merkle_root)), "wrong Merkle root");
  }
  function validateTransaction(t, txid, height) {
    assert.equal(t.txid, txid);
    assert.deepEqual(double(serialize(t)), reverse(t.txid));
    assert.equal(t.status.confirmed, true);
    assert.equal(t.status.block_height, height);
    if (blocks.has(height)) assert.equal(t.status.block_hash, blocks.get(height).id);
    return t;
  }
  return { checkBranch, validateTransaction, inclusion, blocks };
}

module.exports = function checkChain({ demo, digest, stmt, json, sha, output, tagged, sn }) {
  const vending = demo.name === "vending";
  const { checkBranch, validateTransaction, inclusion } = chainEvidence({ demo, stmt, json, sha });
  for (const i of [0, 1]) {
    function transaction(role, height) {
      return validateTransaction(json(role + i), demo.transactions[role], height);
    }
    const fund = transaction("fund", vending ? 980821 : 980834);
    const spend = transaction("spend", vending ? 980826 : 980841);
    if (vending) {
      const paid = transaction("payment", inclusion);
      assert.equal(paid.vin.length, 1);
      assert.equal(paid.vin[0].txid, fund.txid);
      assert.equal(paid.vin[0].vout, 1);
      assert.equal(fund.vout[1].value, 2565);
      checkVendingPayment(paid, stmt, digest, sn, 980826 - inclusion + 1);
      checkBranch(fund.txid, json("fundBranch" + i), 980821, 2300);
      const proof = json("paymentBranch" + i);
      checkBranch(paid.txid, proof, inclusion, 2069);
      assert.throws(() => checkBranch(fund.txid, proof, inclusion, 2069), /wrong Merkle root/);
      checkBranch(spend.txid, json("spendBranch" + i), 980826, 3191);
    } else {
      const origin = transaction("origin", 980814);
      const trigger = transaction("trigger", inclusion);
      assert.equal(origin.vout[2].value, 738);
      assert.deepEqual(outpoint(trigger.vin[0]), stmt.subarray(65, 101));
      const proof = json("branch" + i);
      checkBranch(trigger.txid, proof, inclusion, 430);
      assert.throws(() => checkBranch(origin.txid, proof, inclusion, 430), /wrong Merkle root/);
    }
    const locked = fund.vout[0], v = spend.vin[0], o = spend.vout[0];
    assert.equal(locked.value, 1000);
    assert.equal(locked.scriptpubkey, "5120" + output);
    assert.equal(spend.vin.length, 1);
    assert.equal(spend.vout.length, 1);
    assert.equal(v.txid, fund.txid);
    assert.equal(v.vout, 0);
    assert.equal(o.value, 850);
    assert.equal(spend.fee, locked.value - o.value);
    assert.equal(v.witness.length, 1);
    const signature = hex(v.witness[0], 64);
    // BIP341 SIGHASH_DEFAULT, key path, input zero, no annex.
    const msg = tagged(
      "TapSighash", hex("0000"), uint(spend.version), uint(spend.locktime),
      sha(outpoint(v)), sha(uint(locked.value, 8)), sha(sized(hex(locked.scriptpubkey))),
      sha(uint(v.sequence)), sha(payment(o)), Buffer.alloc(5),
    );
    assert(sn.verify(signature, msg, hex(output)));
    msg[0] ^= 1;
    assert(!sn.verify(signature, msg, hex(output)));
  }
  if (vending) {
    console.log("600 sat payment, claimant tag and statement digest at 980823, second confirmation 980824 PASS");
    console.log("Lock 1000 sats at 980821, redemption 850 sats at 980826, signature PASS");
  } else {
    console.log("738 sat trigger included at 980835, second confirmation 980836 PASS");
    console.log("Separate lock 1000 sats at 980834, redemption 850 sats at 980841, signature PASS");
  }
};

module.exports.chainEvidence = chainEvidence;
module.exports.paymentReason = paymentReason;
