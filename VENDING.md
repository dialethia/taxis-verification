# Vending on Bitcoin

The [Vending demonstration](https://tacit.finance/taxis/#demo-vending) used a self-payment. The payment and the later redemption spent different outputs of the same funding transaction.

**The publisher [discarded the lock file](https://gist.github.com/z0r0z/4d9c615db3ae77c13b03dfc939e6df76/77ee9193ca2f21527c8dc045e58193f2f335482e#file-7-downloads-md).** The replay checks the supplied nonce words against the proof. It cannot derive them from a lock header or compare the header to the statement. The 75 ETH and Tripwire replays still require their headers.

## Run from the repository root

Use Node 20+, npm and curl.

```sh
npm ci --ignore-scripts
node fetch.cjs --vending
node verify.cjs --vending
```

Fetch saves the pinned Gist manifest and four public Vending files, the 732-byte verifier key, transaction data and Merkle branches from mempool.space and Blockstream, and block data from mempool.space in ignored `data/vending/`. Verification is offline. Expect the unavailable-header message and exit zero after the redemption signature passes.

## Reading the result

| Block | Evidence |
|---|---|
| 980821 | [Funding](https://mempool.space/tx/915b3c597866513af42a954f9e91f8d2c939b5928c0e33a66d980521482c3664) output 0 locks 1,000 sats. Output 1 holds 2,565 sats. |
| 980823 | [Payment](https://mempool.space/tx/d421981ea953297c79c5fe11b4a960c492bea21e236567dadf21f1977abd6899) spends output 1 and pays 600 sats to the required script. Its OP_RETURN names the claimant and statement. This counts as confirmation one. |
| 980824 | The next linked block gives the second confirmation. |
| 980826 | [Redemption](https://blockstream.info/tx/97a8239f9f32a3faae970305ed8a793e814d14e16d3ea9829c5490bfc6a1d175) spends output 0, paying 850 sats with a 150 sat fee. |

The replay verifies the Groth16 proof using the published verifier key and checks all five inputs against the [program identifier](https://github.com/z0r0z/tacit/blob/6eb858d292aac2a765d41dee47864e3fa34f1a52/dapp/taxis/index.html#L985), masked statement digest, successful exit, verification key root and packed nonce. The 130-byte statement fixes the checkpoint at 980802, difficulty bits, minimum price, pay script, two-confirmation requirement and seed.

The [gate](https://gist.githubusercontent.com/z0r0z/4d9c615db3ae77c13b03dfc939e6df76/raw/77ee9193ca2f21527c8dc045e58193f2f335482e/sources__btc-gate__core__src__lib.rs) requires at least 600 sats in a single output to the exact script. Its one OP_RETURN must push 64 bytes directly, with a 32-byte x-only claimant key followed by the masked statement digest. The payment selects the claimant. The gate requires a claimant signature binding the statement and payment txid. That signature is private witness data. The public statement alone identifies neither claimant nor exact payment.

Separately, the replay recomputes all three txids and verifies all three Merkle paths against linked headers and proof of work through 980826. It reconstructs the Taproot output from public metadata and verifies the redemption signature. These checks cannot identify the proof's exact witness or how the signer obtained the spending key. They rely on the published program and verifier material, with no program rebuild, ceremony replay, full node validation or independent fork choice.

Controls reject changed proof inputs, underpayment, split payments, a wrong script, missing, duplicate or malformed tags, an invalid claimant coordinate, a wrong statement digest, one confirmation, a substituted Merkle leaf and a changed redemption signature message.
