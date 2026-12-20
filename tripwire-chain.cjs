// Strict, demo-specific serialization. Every count and script fits one byte.
const assert = require("node:assert/strict");
const { transactions } = require("./tripwire.cjs");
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

module.exports = function checkChain({ stmt, json, sha, output, tagged, sn }) {
  const double = (bytes) => sha(sha(bytes));
  const blocks = new Map();
  for (const top of [980836, 980826, 980816])
    for (const b of json("blocks" + top)) blocks.set(b.height, b);

  const checkpoint = stmt.readUInt32LE(25);
  const inclusion = 980835;
  const minimum = stmt.readUInt16LE(101);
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
    assert.equal(blocks.get(tip).id, "000000000000000000011dffeb5b104e0c846840300acd6347d157a426836308");
  }
  checkHeaders(980836);
  assert.throws(() => checkHeaders(980835), /too few confirmations/);
  function checkBranch(id, proof) {
    assert.equal(proof.block_height, inclusion);
    assert.equal(proof.pos, 430);
    assert.equal(proof.merkle.length, 13);
    let node = reverse(id), pos = proof.pos;
    for (const sibling of proof.merkle) {
      const other = reverse(sibling);
      node = double(cat(pos % 2 ? [other, node] : [node, other]));
      pos >>= 1;
    }
    assert(node.equals(reverse(blocks.get(inclusion).merkle_root)), "wrong Merkle root");
  }
  for (const i of [0, 1]) {
    function transaction(role, height) {
      const t = json(role + i);
      assert.equal(t.txid, transactions[role]);
      assert.deepEqual(double(serialize(t)), reverse(t.txid));
      assert.equal(t.status.confirmed, true);
      assert.equal(t.status.block_height, height);
      if (blocks.has(height)) assert.equal(t.status.block_hash, blocks.get(height).id);
      return t;
    }
    const origin = transaction("origin", 980814);
    const trigger = transaction("trigger", inclusion);
    assert.equal(origin.vout[2].value, 738);
    assert.deepEqual(outpoint(trigger.vin[0]), stmt.subarray(65, 101));
    const proof = json("branch" + i);
    checkBranch(trigger.txid, proof);
    assert.throws(() => checkBranch(origin.txid, proof), /wrong Merkle root/);

    const fund = transaction("fund", 980834);
    const spend = transaction("spend", 980841);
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
  console.log("738 sat trigger included at 980835, second confirmation 980836 PASS");
  console.log("Separate lock 1000 sats at 980834, redemption 850 sats at 980841, signature PASS");
};
