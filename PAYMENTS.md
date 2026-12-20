# Two 600-sat payments to the same script

Both transactions have enough confirmations. One lacks the 32-byte statement digest required by [Vending](VENDING.md). The checker applies the same public conditions to both historical records and reports the difference.

## Run

From the repository root with Node 20+, npm and curl, start with the existing Vending and Tripwire caches. Skip the first three commands if already installed and fetched.

```sh
npm ci --ignore-scripts
node fetch.cjs --vending
node fetch.cjs --tripwire
node fetch.cjs --payments
node payments.cjs
node payments.cjs --json
node report.cjs
node --test payments.test.cjs
```

For a side-by-side view, open the local HTML path printed by `node report.cjs`. Expand the transaction details to compare the raw scripts. The report needs no server, JavaScript or network. It is a snapshot at block 980826. A failed check leaves any previous snapshot unchanged.

The payments fetch adds only two Merkle branches for the earlier transaction under ignored `data/payments/`. The comparison and tests run offline. The earlier transaction is also Tripwire's trigger origin. No Tripwire proof or lock header is needed for this comparison.

| Bitcoin record | Confirmations at 980826 | OP_RETURN payload | Result |
|---|---:|---|---|
| [980814](https://mempool.space/tx/5803b0e505a26f55772128925c6f5993798c5cb9b1971edd5408715c77eb25fa) | 13 | 32 bytes | TAG_LENGTH |
| [980823](https://blockstream.info/tx/d421981ea953297c79c5fe11b4a960c492bea21e236567dadf21f1977abd6899) | 4 | Same 32 bytes plus statement digest | MATCH |

The checker recomputes the txids and checks the two providers' Merkle branches against linked proof-of-work headers from the statement checkpoint. Each payment needs at least two confirmations and a single output paying at least 600 sats to the specified script. Exactly one OP_RETURN must directly push 64 bytes containing a valid x-only claimant coordinate and the masked statement digest. The earlier payment also predates lock funding. Funding time is outside this predicate.

**Interpretation.** A verified report means the evidence checked out, even when a payment fails the public conditions. The separate offline Vending replay checks the published Groth16 proof and Bitcoin redemption signature. The publisher discarded the lock, so its header remains unavailable and the nonce words are supplied. The exact payment witness and claimant signature remain private. No claim of ownership, intent, current eligibility, lock opening, full node validation or signer provenance follows.

JSON consumers should require exit zero and `status: "verified"`. The chronological `payments` rows contain lowercase `tagHex` without the OP_RETURN and push bytes. The `digest` is null when absent. A missing, corrupt or inconsistent required record produces exit 1, `status: "unverified"`, a failing stage and an empty array. Invalid command arguments exit 2.
