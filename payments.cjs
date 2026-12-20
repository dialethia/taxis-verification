// Offline comparison of two historical payments under one Vending statement.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { schnorr } = require("@noble/curves/secp256k1");
const { paymentReason, chainEvidence } = require("./bitcoin-chain.cjs");
const demo = require("./vending.cjs");
const { origin } = require("./tripwire.cjs").transactions;
const tip = 980826;
const sha = (bytes) => createHash("sha256").update(bytes).digest();
const read = (file) => fs.readFileSync(__dirname + "/data/" + file);

function compare(load = read) {
  const raw = load("vending/data__vending__statement.json");
  assert.equal(sha(raw).toString("hex"), "b2ec65812ab2680526c54274bd15719f49a99a5acb8f310ba77c4350870debd0");
  const stmt = Buffer.from(JSON.parse(raw).S, "hex");
  const digest = sha(stmt);
  digest[0] &= 0x1f;
  const json = (name) => JSON.parse(load("vending/" + name));
  const { blocks, validateTransaction, checkBranch } = chainEvidence({ demo, stmt, json, sha });
  assert.equal(blocks.get(tip).id, "000000000000000000010e1473fb9784210c1e5ba2d5a75c74a04a8fd092af22");
  assert.equal(blocks.get(980802).id, Buffer.from(stmt.subarray(29, 61)).reverse().toString("hex"));

  function row(txid, height, position, source, branch) {
    const confirmations = tip - height + 1;
    const records = [0, 1].map((i) => {
      const t = validateTransaction(JSON.parse(load(source + i)), txid, height);
      checkBranch(txid, JSON.parse(load(branch + i)), height, position);
      const reason = paymentReason(t.vout, stmt, digest, schnorr, confirmations);
      // Both pinned transactions pay at index zero and use one direct push at index one.
      const [paid, tag] = t.vout;
      const bytes = Buffer.from(tag.scriptpubkey, "hex");
      assert.equal(bytes[0], 0x6a);
      assert.equal(bytes[1], bytes.length - 2);
      const tagHex = bytes.subarray(2).toString("hex");
      return {
        txid, height, sats: paid.value, script: paid.scriptpubkey,
        tagBytes: bytes.length - 2, tagHex, confirmations,
        matches: reason === "MATCH", reason,
        digest: tagHex.length === 128 ? tagHex.slice(64) : null,
      };
    });
    assert.deepEqual(records[0], records[1]);
    return records[0];
  }
  return {
    tip, statementDigest: digest.toString("hex"), minimumConfirmations: stmt.readUInt16LE(96),
    payments: [
      row(origin, 980814, 998, "tripwire/origin", "payments/branch"),
      row(demo.transactions.payment, 980823, 2069, "vending/payment", "vending/paymentBranch"),
    ],
  };
}

function report() {
  let stage = "payment_evidence";
  try {
    const comparison = compare();
    stage = "vending_replay";
    // Require the full existing proof and redemption checks to exit successfully.
    execFileSync(process.execPath, [__dirname + "/verify.cjs", "--vending"], { stdio: "pipe" });
    return {
      status: "verified", ...comparison, proof: "verified", lockHeader: "unavailable",
      redemptionSignature: "verified", claimantSignature: "private_witness",
    };
  } catch {
    return { status: "unverified", payments: [], reason: "EVIDENCE_UNVERIFIED", stage };
  }
}

if (require.main === module) {
  if (process.argv.length > 3 || ![undefined, "--json"].includes(process.argv[2])) {
    console.error("Usage: node payments.cjs [--json]");
    process.exit(2);
  }
  const result = report();
  if (result.status !== "verified") process.exitCode = 1;
  if (process.argv[2] === "--json") console.log(JSON.stringify(result, null, 2));
  else if (process.exitCode) console.error("Unverified at", result.stage, "Check the cached evidence.");
  else {
    console.log("Vending public conditions at block", tip, "— minimum 2 confirmations");
    console.log("Statement digest", result.statementDigest);
    for (const p of result.payments) {
      console.log(p.height, p.txid);
      console.log(p.sats, "sats to", p.script, "—", p.confirmations, "confirmations");
      console.log(p.tagBytes, "tag bytes —", p.reason, p.digest || "(no digest)");
    }
    console.log("Published proof and redemption signature verified. Lock header unavailable.");
    console.log("Public matches cannot identify the private payment witness or verify its claimant signature.");
  }
}
module.exports = { compare };
