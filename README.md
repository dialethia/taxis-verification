# Checking the Taxis 75 ETH demonstration

[Taxis, thread by thread](https://dialethia.github.io/taxis-verification/explainer.html) · Try the interactive simulation and compare it with the recorded spends.

[Claimant-bound Bitcoin experiment](CLAIMANT.md) · Reconstruct the Taproot address and verify the spend offline.

[Explore the three Taxis demonstrations](https://dialethia.github.io/taxis-verification/) · [Compare two 600-sat payments](https://dialethia.github.io/taxis-verification/payments.html)

I independently verified the published Groth16 proof for the condition **Starfish holds at least 75 ETH on Ethereum mainnet**. I also checked the Bitcoin spend signature. The interesting part is where the evidence stops. A valid signature alone can't tell us how the signer obtained the key.

This is an independent replay of [z0r0z's published demonstration](https://gist.github.com/z0r0z/4d9c615db3ae77c13b03dfc939e6df76/699aafe81ac1f76f5d20f88b210b19ab52a41535). See the [Taxis instructions](https://github.com/z0r0z/tacit/blob/6eb858d292aac2a765d41dee47864e3fa34f1a52/dapp/taxis/index.html#L865-L874) for the project's own procedure.

For the Bitcoin-to-Bitcoin replays, see [Tripwire](TRIPWIRE.md) and [Vending](VENDING.md).

[Compare two 600-sat payments](PAYMENTS.md) to see why the Vending gate accepts only one tag format.

## Try it

From the repository root, use Node.js 20 or newer, npm and curl. No wallet, RPC credentials, proving machine or full lock download required.

```sh
npm ci --ignore-scripts
npm run fetch
npm test
```

The fetch step reads a pinned GitHub Gist revision and saves its manifest and four relevant files in data/. It also retrieves the 732-byte verification key and only bytes 0–271 of the lock from IPFS. The downloader caps both responses. If a gateway ignores the range request or GitHub rate-limits you, stop and retry later.

The test runs offline. Look for all four results and exit code zero.

```text
75 ETH Groth16 proof PASS
5 input controls rejected
header, statement, inputs and key PASS d0535bd1132717774393638274e5bf99d45fee6c7570ea6019447cd59fee5cf4
Taproot address PASS bc1pfkxcx6m2kmhgtcpd8p6qlggs7zrfrwf30hty6uhj87d532hc85tq2vqhpf
```

To also check the Bitcoin spend, fetch two sets of explorer records and rerun offline.

```sh
npm run fetch -- --bitcoin
npm test -- --bitcoin
```

This adds `Taproot, funding, spend, BIP340/341 signature PASS`. Explorer availability is independent of the proof check.

## What passed

1. **Statement.** The 152-byte balance-v1 statement names chain 1, pool `0x000000000000001a8f86d612db457d7c0252a282` and a threshold of 75,000,000,000,000,000,000 wei. The program identifier, masked statement digest, successful exit, verifier root and packed nonce match the five public inputs and the lock header.
2. **Proof.** [verify.cjs](verify.cjs) checks the ten exported verification-key points against the pinned key and evaluates the Groth16 pairing equation over BLS12-381 using Noble. Increasing each public input by one in isolation caused five rejections. This checks that the verifier responds to each input in this example.
3. **Bitcoin.** The published lock point and refund script reproduce the Taproot output. [Funding output 0](https://mempool.space/tx/4ccff1752f3689260ff479dc5dc0b31dfd8cd2952892a3b746f615dfdd329682) held 7,000 sats. The [key-path spend](https://blockstream.info/tx/e20db2a3e5c119a6a4bc6b12ad8be7017eb9bde36fbecc64e5be99ccee55b513) paid 6,850 sats with a 150 sat fee. The optional check computes this transaction's BIP341 signature digest and verifies its BIP340 signature. Heights and transaction identities rely on mempool.space and Blockstream records. This script doesn't verify block inclusion.

## A separate Ethereum observation

On 20 December 2026, dRPC and Blast returned **76.24385364 ETH** at [block 26,671,834](https://etherscan.io/block/26671834) (13:17:11 UTC). Both reported chain ID 1, a later finalized head and block hash `0x23f90cf5061fd02fd28fc3742a3a058406b4997ec1e979ce908418e985cdc13c`.

To check manually, send this JSON-RPC request to an Ethereum mainnet archive provider. Check the block hash with eth_getBlockByNumber at the same height. Convert the hexadecimal balance to an integer and expect 76243853640000000000 wei.

```json
{"jsonrpc":"2.0","id":1,"method":"eth_getBalance","params":["0x000000000000001a8f86d612db457d7c0252a282","0x196fada"]}
```

This is a provider observation. Neither that exact balance nor the block number appears in the public inputs. The proof leaves open which qualifying state was used.

## Scope and trust

The replay takes the published program identifier and verification key as given. In earlier work I reconstructed the key and compared it byte for byte with the published copy. This replay uses the published copy directly. Its SHA-256 is `bee8798789a88ad622117d9732f976b22cb4518ca2effcbbdc3a447648c0d850`. The manifest checks establish file consistency. They don't authenticate the publisher.

I didn't regenerate the proof, rebuild the guest, replay the ceremony, verify Ethereum consensus or open the full lock. Bitcoin checked a signature. Demonstrating that the proof was the only possible source of the signing key would require additional evidence. This is a check of one published example, with no claim about other locks.

## License

[MIT](LICENSE) applies to this repository. The public artifacts fetched separately remain subject to their respective terms.
