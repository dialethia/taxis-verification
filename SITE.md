# Taxis Verification · local exhibit

Use the [design system](DESIGN.md) for new pages and changes. The homepage, guide and simulator share the learning masthead and visual tokens. The homepage returns to the research theme at the archive.

Open [site/index.html](site/index.html) directly in a browser. The nine pages use relative links, bundled fonts and locally drawn diagrams. No server, wallet, analytics or external requests are required. Source links and block explorer links leave the site when selected.

The HTML records a historical replay of [ba821b7](https://github.com/dialethia/taxis-verification/tree/ba821b7520c99ce78279f2732d9e7adb33efe01a). The browser displays the results and highlights portions of the two tags. It does not verify proofs or evaluate new payments. The exact Ethereum observation comes from that revision’s README. It is separate from the proof inputs.

## Rebuild locally

Use Node 20 or newer, npm and curl in the repository root. The first five fetches populate ignored public fixtures. Skip them if all fixtures are available.

```sh
npm ci --ignore-scripts
node fetch.cjs
node fetch.cjs --bitcoin
node fetch.cjs --tripwire
node fetch.cjs --vending
node fetch.cjs --payments
node build-site.cjs
```

The [claimant experiment](CLAIMANT.md) has a bundled fixture and needs no fetch. The generator checks it before writing any page. It also runs the existing offline verification commands and payment comparison before writing pages. A failed verification leaves the previous snapshot in place. Revisit the revision, text, links and fixture assumptions when changing the examples. The generated pages are checked in so they work without dependencies.

## Browser checks

With Chrome installed, point PLAYWRIGHT at a local playwright-core installation and run `node site.test.cjs`. The test runs offline, stubs clipboard writes, exercises the highlight and copy controls, checks exact text selection when the clipboard is unavailable, tests badge spacing, page widths and local links, and reports unexpected network requests.

The [interactive guide](site/explainer.html) is a standalone simulation with its own stylesheet and script. The generator links to it and leaves its files intact. Run `node explainer.test.cjs` with the same PLAYWRIGHT setting to check the balance threshold, changed inputs, signature visibility, resets, and key and refund combinations.

The standalone [condition simulator](site/simulator.html) compares simplified public rules using fixed scenarios from [PAYMENTS.md](PAYMENTS.md) and [TRIPWIRE.md](TRIPWIRE.md). It assumes valid records and claimant key material. It never accepts transaction data or checks proofs. Run `node simulator.test.cjs` with the same PLAYWRIGHT setting for timeline, keyboard, reset, missing evidence and boundary cases.

## Attribution

This is an independent project by dialethia. The demonstrations and published materials are from [z0r0z](https://tacit.finance/taxis/). The diagrams are decorative. The fonts are Instrument Serif, IBM Plex Mono and Schibsted Grotesk from [Tacit’s font directory](https://github.com/z0r0z/tacit/tree/6eb858d292aac2a765d41dee47864e3fa34f1a52/dapp/fonts). Their SIL Open Font Licenses are included in site/fonts.
