if (process.argv.length > 3 || ![undefined, "--bitcoin", "--tripwire", "--vending"].includes(process.argv[2])) {
  console.error("Usage: node verify.cjs [--bitcoin | --tripwire | --vending]");
  process.exit(2);
}
const vending = process.argv[2] === "--vending";
const demo = vending ? require("./vending.cjs") :
  process.argv[2] === "--tripwire" ? require("./tripwire.cjs") : null;
const { bls12_381: b } = require("@noble/curves/bls12-381"),
  assert = require("node:assert/strict"),
  hash = (x) =>
    require("node:crypto").createHash("sha256").update(x).digest("hex");
const fs = require("node:fs"),
  raw = (n) => fs.readFileSync(__dirname + (demo ? "/data/" + demo.name + "/" : "/data/") + n);
const manifest = raw("MANIFEST.sha256");
assert.equal(
  hash(manifest),
  demo ? demo.manifestHash : "d0535bd1132717774393638274e5bf99d45fee6c7570ea6019447cd59fee5cf4",
);
function read(name) {
  const file = (demo ? "data__" + demo.name + "__" : "data__75eth__") + name,
    bytes = raw(file);
  assert(
    manifest
      .toString()
      .split("\n")
      .includes(hash(bytes) + "  " + file),
    file,
  );
  return bytes.toString();
}
// Decode the exported affine coordinates, then compare with the compressed key.
const s = JSON.parse(read("statement.json")),
  p = JSON.parse(read("public_inputs.json")).public_inputs.map(BigInt),
  lines = read("export-proof.txt").trim().split("\n").slice(1);
const points = lines.map((line) => {
  const [id, ...coords] = line.split(/\s+/),
    v = coords.map(BigInt);
  assert(v.every((x) => x >= 0n && x < b.fields.Fp.ORDER));
  const [x, y, u, w] = v,
    pt =
      v.length === 2
        ? b.G1.Point.fromAffine({ x, y })
        : b.G2.Point.fromAffine({ x: { c0: x, c1: y }, y: { c0: u, c1: w } });
  pt.assertValidity();
  assert(pt.isTorsionFree() && !pt.is0());
  return pt;
});
assert.deepEqual(
  lines.map((l) => l.split(" ")[0]),
  ["alpha", "beta", "gamma", "delta", ...Array(6).fill("ic"), "a", "b", "c"],
);
const vk = raw("key");
assert.equal(vk.length, 732);
assert.equal(
  hash(vk),
  "bee8798789a88ad622117d9732f976b22cb4518ca2effcbbdc3a447648c0d850",
);
const g1 = (o) => b.G1.Point.fromHex(vk.subarray(o, o + 48)),
  g2 = (o) => b.G2.Point.fromHex(vk.subarray(o, o + 96));
const alpha = g1(0),
  beta = g2(96),
  gamma = g2(192),
  delta = g2(336),
  [A, B, C] = points.slice(10);
assert.equal(vk.readUInt32BE(432), 6);
assert.equal(vk.readBigUInt64BE(724), 0n);
const ic = Array.from({ length: 6 }, (_, i) => g1(436 + 48 * i));
[alpha, beta, gamma, delta, ...ic].forEach((pt, i) =>
  assert(pt.equals(points[i])),
);
assert(gamma.equals(b.G2.Point.BASE));
const stmt = Buffer.from(s.S, "hex");
const words = s.nonce_words;
assert.equal(words.length, 4);
assert(words.every((n) => Number.isInteger(n) && n >= 0 && n < 2130706433));
assert.deepEqual(p, [
  BigInt(s.program_vkey),
  BigInt("0x" + hash(stmt)) % (1n << 253n),
  0n,
  83960146348496814183195590144795274058764451818716359375255161226434597714n,
  words.reduce((a, x) => (a << 31n) + BigInt(x), 0n),
]);
assert(p.every((x) => x >= 0n && x < b.fields.Fr.ORDER));
// Groth16 pairing product with the proof's A negated.
const F = b.fields.Fp12;
function verify(inputs) {
  const X = inputs.reduce(
    (a, x, i) => (x ? a.add(ic[i + 1].multiply(x)) : a),
    ic[0],
  );
  return F.eql(
    b.pairingBatch([
      { g1: A.negate(), g2: B },
      { g1: alpha, g2: beta },
      { g1: X, g2: gamma },
      { g1: C, g2: delta },
    ]),
    F.ONE,
  );
}
assert(verify(p));
console.log(vending ? "Vending Groth16 proof PASS" : demo ? "Tripwire Groth16 proof PASS" : "75 ETH Groth16 proof PASS");
for (let i = 0; i < 5; i++) {
  const q = p.slice();
  q[i]++;
  assert(!verify(q));
}
console.log("5 input controls rejected");
const json = (n) => JSON.parse(raw(n)),
  hex = (x) => Buffer.from(x, "hex"),
  cat = Buffer.concat,
  sha = (x) => hex(hash(x));

assert.equal(BigInt(s.digest), p[1]);
if (vending) {
  assert.equal(s.program_vkey, "0x00d53c9814f755005ece54bfd66aa4fc72d5205b0c07a45ec4c037d285ae73aa");
  assert.equal(stmt.length, 130);
  assert.equal(stmt.subarray(0, 25).toString(), "tacit-praxis-demo-vend-v1");
  assert.equal(stmt.readUInt32LE(25), 980802);
  assert.deepEqual(stmt.subarray(29, 61), hex("00000000000000000000f603a59b7f0396ccb7437748016ff28ae4f42ae5b1ed").reverse());
  assert.equal(stmt.readUInt32LE(61), 0x17021709);
  assert.equal(stmt.readBigUInt64LE(65), 600n);
  assert.equal(stmt[73], 22);
  assert.equal(stmt.subarray(74, 96).toString("hex"), "001476bff32c62f85e4a7177c7a8a2fe138532365253");
  assert.equal(stmt.readUInt16LE(96), 2);
} else if (demo) {
  assert.equal(s.program_vkey, "0x00d5bca5ddc08db4657e43161753c12ea6053dde4fe599cf41cc9f5e0d4fa292");
  assert.equal(stmt.length, 167);
  assert.equal(stmt.subarray(0, 25).toString(), "tacit-praxis-demo-trip-v1");
  assert.equal(stmt.readUInt32LE(25), 980815);
  assert.deepEqual(stmt.subarray(29, 61), hex("00000000000000000001ed486050ea892a5f2a48a851a8748f707fb586b27b31").reverse());
  assert.equal(stmt.readUInt32LE(61), 0x17021709);
  assert.equal(hex(demo.transactions.origin).reverse().toString("hex"), stmt.subarray(65, 97).toString("hex"));
  assert.equal(stmt.readUInt32LE(97), 2);
  assert.equal(stmt.readUInt16LE(101), 2);
  assert.equal(stmt.subarray(103, 135).toString("hex"), "aedecd32df20a6a36e418a5cd98e7833455f0f6add02aa891dd09ee993573187");
} else {
  assert.equal(
    s.program_vkey,
    "0x00fc90f59909a6caf12346755490d3fe45315a2f55feb028bacc5c1151393fe7",
  );
  assert.equal(stmt.length, 152);
  assert.equal(stmt.subarray(0, 28).toString(), "tacit-praxis-demo-balance-v1");
  assert.equal(stmt.readBigUInt64LE(28), 1n);
  assert.equal(
    stmt.subarray(36, 56).toString("hex"),
    "000000000000001a8f86d612db457d7c0252a282",
  );
  assert.equal(
    BigInt("0x" + stmt.subarray(56, 88).toString("hex")),
    75n * 10n ** 18n,
  );
  assert.equal(
    stmt.subarray(88, 120).toString("hex"),
    "e76f295b41fd31e60d319f9241ee6622e7b21d1df3dfeefc189e652b58784b1f",
  );
}
if (vending) {
  console.log("Lock header unavailable (discarded by publisher). Using supplied nonce words.");
  console.log("statement, inputs and key PASS", hash(manifest));
} else {
  const h = raw(demo ? "header" : "header75");
  const ciphertextId = hash(h.subarray(0, 112));
  if (!demo) assert.equal(ciphertextId, s.ciphertext_id);
  const nonce = sha(cat([Buffer.from("tacit-praxis-nonce-v2"), hex(ciphertextId)]));
  assert.deepEqual(words, [0, 4, 8, 12].map((i) => nonce.readUInt32BE(i) % 2130706433));
  assert.equal(h.length, 272);
  assert.equal(
    hash(h),
    demo ? demo.headerHash : "bf6182842cc01d67f67d19755afa9cca50fcf14e203d823366335daa67cfc0d2",
  );
  assert.equal(h.subarray(0, 8).toString(), "PXLOCK01");
  assert.deepEqual(
    Array.from({ length: 9 }, (_, i) => Number(h.readBigUInt64LE(8 + i * 8))),
    [946275, 4864, 152, 16, 11, 8, 75, 64, 1736375024658487],
  );
  assert(h.subarray(80, 112).equals(stmt.subarray(-32)));
  p.forEach((x, i) =>
    assert.equal(
      BigInt(
        "0x" +
          Buffer.from(h.subarray(112 + 32 * i, 144 + 32 * i))
            .reverse()
            .toString("hex"),
      ),
      x,
    ),
  );
  console.log("header, statement, inputs and key PASS", hash(manifest));
}
const { schnorr: sn, secp256k1: secp } = require("@noble/curves/secp256k1"),
  { bech32m } = require("@scure/base"),
  lock = JSON.parse(read("btc-lock.json"));
const tagged = (tag, ...args) => Buffer.from(sn.utils.taggedHash(tag, ...args)),
  little = (n, len) =>
    hex(
      BigInt(n)
        .toString(16)
        .padStart(len * 2, "0"),
    ).reverse(),
  sized = (x) => cat([little(x.length, 1), x]);
assert.equal(
  secp.Point.fromHex(s.lock_point).toHex(true).slice(2),
  lock.internal_key,
);
assert.equal(lock.refund_height, demo ? 981950 : 1007108);
const leaf = cat([
  hex("03"),
  little(lock.refund_height, 3),
  hex("b17520"),
  hex(lock.refund_key),
  hex("ac"),
]);
assert.equal(leaf.toString("hex"), lock.refund_leaf);
const root = tagged("TapLeaf", hex("c0"), sized(leaf));
assert.equal(root.toString("hex"), lock.merkle_root);
const tweak = BigInt(
  "0x" + tagged("TapTweak", hex(lock.internal_key), root).toString("hex"),
);
const output = secp.Point.fromHex("02" + lock.internal_key)
  .add(secp.Point.BASE.multiply(tweak))
  .toHex(true)
  .slice(2);
assert.equal(output, lock.output_key);
assert.equal(
  bech32m.encode("bc", [1, ...bech32m.toWords(hex(output))]),
  lock.address,
);
console.log("Taproot address PASS", lock.address);
if (demo) {
  require("./bitcoin-chain.cjs")({ demo, digest: hex(s.digest.slice(2)), stmt, json, sha, output, tagged, sn });
} else if (process.argv[2] === "--bitcoin") {
  // Specific to this one-input, one-output Taproot key-path spend with no annex.
  for (let i = 0; i < 2; i++) {
    const t = json("fund" + i),
      u = json("spend" + i),
      v = u.vin[0],
      o = u.vout[0];
    assert.equal(
      t.txid,
      "4ccff1752f3689260ff479dc5dc0b31dfd8cd2952892a3b746f615dfdd329682",
    );
    assert.equal(
      u.txid,
      "e20db2a3e5c119a6a4bc6b12ad8be7017eb9bde36fbecc64e5be99ccee55b513",
    );
    assert(t.status.confirmed && u.status.confirmed);
    assert.equal(t.status.block_height, 980811);
    assert.equal(u.status.block_height, 980938);
    assert.equal(v.txid, t.txid);
    assert.equal(v.vout, 0);
    assert.equal(t.vout[0].scriptpubkey, "5120" + output);
    assert.equal(t.vout[0].value, 7000);
    assert.equal(u.vin.length, 1);
    assert.equal(u.vout.length, 1);
    assert.equal(o.value, 6850);
    assert.equal(u.fee, 150);
    assert.equal(o.scriptpubkey, t.vin[0].prevout.scriptpubkey);
    assert.equal(v.witness.length, 1);
    assert.equal(v.witness[0].length, 128);
    const msg = tagged(
      "TapSighash",
      hex("0000"),
      little(u.version, 4),
      little(u.locktime, 4),
      sha(cat([hex(t.txid).reverse(), little(0, 4)])),
      sha(little(7000, 8)),
      sha(sized(hex("5120" + output))),
      sha(little(v.sequence, 4)),
      sha(cat([little(o.value, 8), sized(hex(o.scriptpubkey))])),
      Buffer.alloc(5),
    );
    assert(sn.verify(hex(v.witness[0]), msg, hex(output)));
  }
  console.log("Taproot, funding, spend, BIP340/341 signature PASS");
}
