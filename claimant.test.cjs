const { test } = require("node:test");
const assert = require("node:assert/strict");
const { check, replay } = require("./claimant.cjs");
const fixture = require("./fixtures/claimant.json");
test("published address and Bitcoin signature message", () => {
  const r = replay();
  assert.equal(
    r.address,
    "bc1phrkwvwvz78t8ggr77uxlvkarl34dep70gggrmtqpfevdj9594kls6efkq8",
  );
  assert.equal(
    r.digest,
    "d2ba19f7fbd2d5c1fbfdd8e9d6426b145b67821fa4341e0d258da2ab1469429f",
  );
  assert.equal(r.locked - r.paid, 300);
});
for (const [name, mutate] of Object.entries({
  "lock point parity": (f) => (f.lockPoint = "02" + f.lockPoint.slice(2)),
  "claimant point": (f) => (f.claimant = f.lock.refund_key),
  "refund key": (f) => (f.lock.refund_key = f.claimant),
  "refund height": (f) => f.lock.refund_height++,
  "funding amount": (f) =>
    (f.funding = f.funding.replace("e803000000000000", "e903000000000000")),
  // A witness change preserves the txid. Rejection must reach signature verification.
  "spend signature": (f) => {
    const b = Buffer.from(f.spending, "hex");
    // Use a different bit so the checker's own ^ 1 control cannot undo this change.
    b[b.length - 5] ^= 2;
    f.spending = b.toString("hex");
  },
}))
  test("reject changed " + name, () => {
    const f = structuredClone(fixture);
    mutate(f);
    assert.throws(
      () => check(f),
      name === "spend signature" ? /schnorr.verify/ : assert.AssertionError,
    );
  });
