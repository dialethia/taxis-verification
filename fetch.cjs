if (process.argv.length > 3 || ![undefined, "--bitcoin", "--tripwire", "--vending", "--payments"].includes(process.argv[2])) {
  console.error("Usage: node fetch.cjs [--bitcoin | --tripwire | --vending | --payments]");
  process.exit(2);
}
const vending = process.argv[2] === "--vending";
const demo = vending ? require("./vending.cjs") :
  process.argv[2] === "--tripwire" ? require("./tripwire.cjs") : null;
// Public data only. No downloaded scripts are loaded or executed.
const fs = require("node:fs"),
  { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto"),
  assert = require("node:assert/strict");
process.chdir(__dirname);
fs.mkdirSync("data", { recursive: true });
function get(url, limit, range = false) {
  const body = execFileSync(
    "curl",
    [
      "-q",
      "-fsS",
      "--max-time",
      "60",
      "--max-filesize",
      String(limit),
      ...(range ? ["--range", "0-271"] : []),
      url,
    ],
    { maxBuffer: limit },
  );
  assert(body.length > 0 && body.length <= limit);
  return body;
}
function save(name, body, digest) {
  if (digest)
    assert.equal(createHash("sha256").update(body).digest("hex"), digest, name);
  fs.writeFileSync("data/" + name, body);
  console.log(name, body.length, "bytes");
}
if (process.argv[2] === "--payments") {
  const { origin } = require("./tripwire.cjs").transactions;
  fs.mkdirSync("data/payments", { recursive: true });
  for (const [i, api] of ["https://mempool.space/api/", "https://blockstream.info/api/"].entries())
    save("payments/branch" + i, get(api + "tx/" + origin + "/merkle-proof", 10000));
} else if (demo) {
  const { transactions, manifestHash, headerHash } = demo;
  const folder = demo.name + "/";
  fs.mkdirSync("data/" + folder, { recursive: true });
  const base = "https://gist.githubusercontent.com/z0r0z/4d9c615db3ae77c13b03dfc939e6df76/raw/77ee9193ca2f21527c8dc045e58193f2f335482e/";
  const manifest = get(base + "MANIFEST.sha256", 100000);
  save(folder + "MANIFEST.sha256", manifest, manifestHash);
  for (const file of ["statement.json", "public_inputs.json", "export-proof.txt", "btc-lock.json"]) {
    const name = "data__" + demo.name + "__" + file;
    const entry = manifest.toString().split("\n").find((line) => line.endsWith("  " + name));
    assert(entry && /^[0-9a-f]{64}  /.test(entry));
    save(folder + name, get(base + name, 100000), entry.slice(0, 64));
  }
  const ipfs = "https://ipfs.filebase.io/ipfs/";
  save(folder + "key", get(ipfs + "QmXDg994YEy2E5XymiWnsaWmmQPwXsfaifouwcPUoShWCn", 732),
    "bee8798789a88ad622117d9732f976b22cb4518ca2effcbbdc3a447648c0d850");
  const header = "data/tripwire/header";
  if (!vending && !(fs.existsSync(header) && fs.statSync(header).size === 272 &&
        createHash("sha256").update(fs.readFileSync(header)).digest("hex") === headerHash)) {
    save("tripwire/header", get(ipfs + "QmWtdsCtisQMjB8tgxTW72TR4PcAC2s1KdkSNFnshEBcUo", 272, true), headerHash);
  }
  for (const [i, api] of ["https://mempool.space/api/", "https://blockstream.info/api/"].entries()) {
    for (const [role, id] of Object.entries(transactions))
      save(folder + role + i, get(api + "tx/" + id, 100000));
    if (vending) {
      for (const [role, id] of Object.entries(transactions))
        save(folder + role + "Branch" + i, get(api + "tx/" + id + "/merkle-proof", 10000));
    } else {
      save(folder + "branch" + i, get(api + "tx/" + transactions.trigger + "/merkle-proof", 10000));
    }
  }
  for (const height of demo.batches)
    save(folder + "blocks" + height, get("https://mempool.space/api/blocks/" + height, 100000));
} else if (process.argv[2] === "--bitcoin") {
  for (const [i, base] of [
    "https://mempool.space/api/tx/",
    "https://blockstream.info/api/tx/",
  ].entries()) {
    save(
      "fund" + i,
      get(
        base +
          "4ccff1752f3689260ff479dc5dc0b31dfd8cd2952892a3b746f615dfdd329682",
        100000,
      ),
    );
    save(
      "spend" + i,
      get(
        base +
          "e20db2a3e5c119a6a4bc6b12ad8be7017eb9bde36fbecc64e5be99ccee55b513",
        100000,
      ),
    );
  }
} else {
  const { files } = JSON.parse(
    get(
      "https://api.github.com/gists/4d9c615db3ae77c13b03dfc939e6df76/699aafe81ac1f76f5d20f88b210b19ab52a41535",
      8000000,
    ),
  );
  const names = [
    "MANIFEST.sha256",
    ...[
      "statement.json",
      "public_inputs.json",
      "export-proof.txt",
      "btc-lock.json",
    ].map((n) => "data__75eth__" + n),
  ];
  for (const name of names) {
    assert(!files[name].truncated, name);
    save(
      name,
      Buffer.from(files[name].content),
      name === names[0]
        ? "d0535bd1132717774393638274e5bf99d45fee6c7570ea6019447cd59fee5cf4"
        : undefined,
    );
  }
  const ipfs = "https://ipfs.filebase.io/ipfs/";
  save(
    "key",
    get(ipfs + "QmXDg994YEy2E5XymiWnsaWmmQPwXsfaifouwcPUoShWCn", 732),
    "bee8798789a88ad622117d9732f976b22cb4518ca2effcbbdc3a447648c0d850",
  );
  save(
    "header75",
    get(ipfs + "Qmd6mrjkZ9Yg3hNR3mcffBF28nkQqmdjsPUoFcybjoh1L2", 272, true),
    "bf6182842cc01d67f67d19755afa9cca50fcf14e203d823366335daa67cfc0d2",
  );
}
