const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { Transaction, Script, p2tr, SigHash } = require("@scure/btc-signer");
const {
  secp256k1: { Point },
  schnorr,
} = require("@noble/curves/secp256k1");
const { createHash } = require("node:crypto");
const hex = (b) => Buffer.from(b).toString("hex"),
  bytes = (h) => Buffer.from(h, "hex");

// Fixed public canary only. No key or signing interface.
function check({ lockPoint: lp, claimant: cp, lock, funding, spending }) {
  assert.equal(lock.network, "bitcoin");
  // Keep the lock point's parity and lift the x-only claimant to even Y.
  const internal = Point.fromHex(lp)
    .add(Point.fromHex("02" + cp))
    .toHex(true)
    .slice(2);
  assert.equal(internal, lock.internal_key);
  assert.equal(lock.refund_height, 982150);
  const leaf = Script.encode([
    lock.refund_height,
    "CHECKLOCKTIMEVERIFY",
    "DROP",
    bytes(lock.refund_key),
    "CHECKSIG",
  ]);
  assert.equal(hex(leaf), lock.refund_leaf);
  const tap = p2tr(internal, { script: leaf }, undefined, true);
  assert.equal(hex(tap.tapMerkleRoot), lock.merkle_root);
  assert.equal(hex(tap.tweakedPubkey), lock.output_key);
  assert.equal(tap.address, lock.address);
  function tx(raw, id) {
    const t = Transaction.fromRaw(bytes(raw));
    assert.equal(t.id, id);
    assert.equal(t.hex, raw);
    return t;
  }
  const fund = tx(
    funding,
    "6a540eca197dac790b8429453c209a54db8c20b5b4301d34ba447ba8819a913d",
  );
  const spend = tx(
    spending,
    "e10f2b490d5adfad27b056af8aaf2a32e8f850306706f6602c50617180a9fc28",
  );
  const out = fund.getOutput(0),
    input = spend.getInput(0);
  assert.equal(hex(out.script), hex(tap.script));
  assert.equal(out.amount, 1000n);
  assert.equal(spend.inputsLength, 1);
  assert.equal(spend.outputsLength, 1);
  assert.equal(hex(input.txid), fund.id);
  assert.equal(input.index, 0);
  assert.equal(input.finalScriptSig?.length ?? 0, 0);
  assert.equal(input.finalScriptWitness.length, 1);
  const sig = input.finalScriptWitness[0];
  assert.equal(sig.length, 64);
  assert.equal(spend.getOutput(0).amount, 700n);
  const digest = (amount) =>
    spend.preimageWitnessV1(0, [out.script], SigHash.DEFAULT, [amount]);
  assert(schnorr.verify(sig, digest(out.amount), tap.tweakedPubkey));
  // Reject a changed signature, amount and verification key.
  const changed = Uint8Array.from(sig);
  changed[63] ^= 1;
  assert(!schnorr.verify(changed, digest(out.amount), tap.tweakedPubkey));
  assert(!schnorr.verify(sig, digest(999n), tap.tweakedPubkey));
  assert(!schnorr.verify(sig, digest(out.amount), bytes(internal)));
  return {
    address: tap.address,
    internal,
    output: lock.output_key,
    refundHeight: lock.refund_height,
    funding: fund.id,
    spending: spend.id,
    locked: Number(out.amount),
    paid: Number(spend.getOutput(0).amount),
    digest: hex(digest(out.amount)),
  };
}
function replay() {
  const raw = fs.readFileSync(__dirname + "/fixtures/claimant.json");
  assert.equal(
    createHash("sha256").update(raw).digest("hex"),
    "25eb13964dde32ff2c0b808d724e9bb4d9cee897553072923467b9888ab15f69",
    "Claimant fixture changed",
  );
  return check(JSON.parse(raw));
}
if (require.main === module) console.log(JSON.stringify(replay(), null, 2));
module.exports = { check, replay };
