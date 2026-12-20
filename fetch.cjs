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
if (process.argv[2] === "--bitcoin") {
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
