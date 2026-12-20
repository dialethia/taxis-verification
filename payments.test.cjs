const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const { schnorr } = require("@noble/curves/secp256k1");
const { paymentReason } = require("./bitcoin-chain.cjs");
const { compare } = require("./payments.cjs");
const read = (n) => fs.readFileSync(__dirname + "/data/" + n);

test("the CLI separates verified evidence from a payment's match", () => {
  const run = spawnSync(process.execPath, [__dirname + "/payments.cjs", "--json"]);
  assert.equal(run.status, 0);
  const result = JSON.parse(run.stdout);
  assert.equal(result.status, "verified");
  assert.equal(result.proof, "verified");
  assert.equal(result.redemptionSignature, "verified");
  assert.equal(result.lockHeader, "unavailable");
  assert.equal(result.payments.length, 2);
  const [early, late] = result.payments;
  assert.equal(early.sats, 600);
  assert.equal(late.sats, 600);
  assert.equal(early.script, late.script);
  assert.equal(early.digest, null);
  assert.equal(late.tagHex, early.tagHex + result.statementDigest);
  assert.equal(late.digest, result.statementDigest);
  assert.deepEqual(result.payments.map((p) =>
    [p.height, p.confirmations, p.tagBytes, p.matches, p.reason]), [
    [980814, 13, 32, false, "TAG_LENGTH"],
    [980823, 4, 64, true, "MATCH"],
  ]);
});

test("the same predicate follows the tag, independent of fixture identity", () => {
  const { S, digest } = JSON.parse(read("vending/data__vending__statement.json"));
  const stmt = Buffer.from(S, "hex");
  const d = Buffer.from(digest.slice(2), "hex");
  const evaluate = (outputs, confs = 2) => paymentReason(outputs, stmt, d, schnorr, confs);
  const [early, short] = JSON.parse(read("tripwire/origin0")).vout;
  const [late, complete] = JSON.parse(read("vending/payment0")).vout;
  assert.equal(evaluate([early, complete]), "MATCH");
  assert.equal(evaluate([late, short]), "TAG_LENGTH");
  assert.equal(evaluate([late, complete], 1), "CONFIRMATIONS");
  assert.equal(evaluate([late, complete, short]), "TAG_COUNT");
  const half = { ...early, value: 300 };
  assert.equal(evaluate([half, half, complete]), "PAYMENT");
  const bad = { ...complete, scriptpubkey: complete.scriptpubkey.slice(0, -2) + "ff" };
  assert.equal(evaluate([late, bad]), "DIGEST");
});

test("missing and contradictory evidence cannot produce a comparison", () => {
  function corrupt(file, mutate) {
    assert.throws(() => compare((n) => {
      if (n !== file) return read(n);
      const obj = JSON.parse(read(n));
      mutate(obj);
      return JSON.stringify(obj);
    }));
  }
  corrupt("payments/branch1", (p) => { p.merkle[0] = "00".repeat(32); });
  corrupt("vending/paymentBranch0", (p) => { p.pos++; });
  corrupt("tripwire/origin1", (t) => { t.status.block_height++; });
  corrupt("vending/payment1", (t) => { t.vout[0].value++; });
  corrupt("vending/blocks980826", (b) => { b[0].nonce++; });
  assert.throws(() => compare((n) => n === "payments/branch0" ? undefined : read(n)));
});
