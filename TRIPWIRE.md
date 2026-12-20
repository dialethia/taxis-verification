# Tripwire on Bitcoin

The [Tripwire demonstration](https://tacit.finance/taxis/#demo-tripwire) involves two different coins. The condition concerns one coin being spent. The later redemption spends a separate Taproot output.

## Replay

From a fresh checkout with Node 20+, npm and curl, run

```sh
npm ci --ignore-scripts
node fetch.cjs --tripwire
node verify.cjs --tripwire
```

The fetch command saves public data in ignored `data/tripwire/`. It retrieves a pinned [Gist manifest and four demo files](https://gist.github.com/z0r0z/4d9c615db3ae77c13b03dfc939e6df76/77ee9193ca2f21527c8dc045e58193f2f335482e), a 732-byte public verifier key, lock bytes 0–271, transaction and Merkle data from mempool.space and Blockstream, and block headers from mempool.space. The lock request has a 272-byte cap. A matching SHA-256 pinned header is reused. Retry the fetch later if a gateway fails. Keep the range and size cap in place.

Verification runs offline. Require exit zero and both final lines covering the trigger and redemption. The replay also checks that changing any of the five proof inputs, using one confirmation, substituting a different transaction in the Merkle path or changing the signature message fails.

## What the evidence establishes

| Block | Observation |
|---|---|
| 980814 | [Trigger coin](https://mempool.space/tx/5803b0e505a26f55772128925c6f5993798c5cb9b1971edd5408715c77eb25fa) output 2 holds 738 sats. |
| 980834 | [Funding](https://mempool.space/tx/ec94eb663d7658deae341d67c03d2570a109a1d925f32fe6afb9ea6120ab97ef) output 0 holds 1,000 sats at the reconstructed lock address. |
| 980835 | [Trigger spend](https://mempool.space/tx/892cfaba1d5634c27e151218ded11389bee71dc3d532e733f0bdf09b83228da4) input 0 consumes the named coin. This counts as confirmation one. |
| 980836 | The next linked header gives the trigger spend its second confirmation. |
| 980841 | [Redemption](https://blockstream.info/tx/90a3666cd5084c87d5bb7f023b2892cee02cc762d92909b633828e7a1ba7c6e7) spends the funding output, paying 850 sats with a 150 sat fee. |

**Proof.** The offline verifier checks the Groth16 pairing against the pinned public key. It checks the [program identifier](https://github.com/z0r0z/tacit/blob/6eb858d292aac2a765d41dee47864e3fa34f1a52/dapp/taxis/index.html#L986), masked statement digest, successful exit, verification key root and nonce derived from the lock header. The 167-byte statement fixes the checkpoint at 980815, difficulty bits, trigger outpoint, two-confirmation minimum, beneficiary and seed. Under the published gate program, a qualifying spend and beneficiary signature are required. The exact spending transaction, branch, heights and signature are private witness details. The replay relies on the published program identifier and verifier material without rebuilding the program or reproducing the ceremony.

**Bitcoin.** The verifier recomputes all four transaction IDs from each explorer's data. It checks the trigger's Merkle path and proof of work on the linked headers from the checkpoint through 980836. This demonstrates a qualifying path independently of which witness the prover used. Other inclusion heights come from explorers. There is no full node validation or fork choice. The amounts and redemption are separate observations outside the proof statement.

**Lock.** The replay compares the header and statement, reconstructs the refund leaf and Taproot output from published metadata, and verifies the redemption's BIP340 signature over its BIP341 message. It does not open the lock, validate the full ciphertext, establish how the signer obtained the key or prove nobody else had it.
