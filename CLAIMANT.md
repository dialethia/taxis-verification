# Claimant-bound output · Bitcoin experiment

What can we check about the key that spent this output? The [21 December 2026 example](https://gist.github.com/z0r0z/4d9c615db3ae77c13b03dfc939e6df76/47ac43318d4f21972ef9557765ad03382c96031a#file-9-claimant-bound-md) used a test key in place of a key recovered by opening a Taxis lock. No proof was involved.

Run from the repository root with Node 20 or newer. Only the install needs network access on a cold cache.

```sh
npm ci --ignore-scripts
node claimant.cjs
node --test claimant.test.cjs
```

The checker exits nonzero on mismatch. Successful output includes the reconstructed address, both transaction IDs and the Bitcoin signature digest. It reads a fixed historical fixture. It never requests a wallet or creates a signature.

## Sources and checks

[The fixture](fixtures/claimant.json) contains public facts from the linked Gist revision and the two raw transactions. Compare the points with the final mainnet example in 9-CLAIMANT-BOUND.md and the lock object with data__bound-canary__btc-lock.json. The original file SHA-256 values were checked against the Gist manifest.

- [Funding hex](https://mempool.space/api/tx/6a540eca197dac790b8429453c209a54db8c20b5b4301d34ba447ba8819a913d/hex)
- [Spend hex](https://blockstream.info/api/tx/e10f2b490d5adfad27b056af8aaf2a32e8f850306706f6602c50617180a9fc28/hex)

Both explorers returned identical bytes for each transaction. The offline checker pins the fixture SHA-256 and recalculates both transaction IDs. It combines the compressed lock point with the even-Y claimant point, reconstructs the refund leaf at height 982,150 and checks the Taproot root, output key, address and funding script. The single input spends output zero (1,000 sats) and pays 700 sats, leaving 300 sats as the fee.

The checker uses the funded script and amount to reconstruct the [BIP 341](https://bips.dev/341/) default key-path signature message and checks the [BIP 340](https://bips.dev/340/) signature. Changed signature, amount and verification key must fail.

## Limits

This replay did not compare the claimant’s public key with a Taxis proof statement. A valid signature cannot establish who held the keys, whether anyone deleted their copy or what the node rejected. The refund script provides a separate spending path. The checker does not validate chain inclusion, replay the reported single-key refusals or establish that a proof opened a lock.
