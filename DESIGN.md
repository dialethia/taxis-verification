# Taxis Verification design system

Give readers a question they can answer. The overview connects two ways of answering it. Choose the treatment by what the reader is doing, even when both appear on one page.

| Reader task | Reference | Treatment |
| --- | --- | --- |
| Learn and experiment | [Guide](site/explainer.html), [Simulator](site/simulator.html) | Ask a concrete question. Show a real example, change one variable, explain the outcome and offer a reset. |
| Verify and research | [Claimant](site/claimant.html), [Payments](site/payments.html) | Lead with what was checked. Keep evidence, limitations, provenance and reproduction links together. |
| Find a starting point | [Overview](site/index.html) | Introduce Taxis and why it matters before naming the tools. Distinguish an illustrative rule, possible applications and real demonstrations. Offer the guide and simulator. Use the dark archive for the transition from an exercise to the recorded evidence. Keep the demos anchor stable. |

## Shared identity

- Use the waveform and Instrument Serif wordmark. Keep Schibsted Grotesk for reading and IBM Plex Mono for small labels, block numbers and identifiers. Bundle fonts locally. Preserve one h1 and logical headings.
- [style.css](site/style.css) supplies base typography, the 1220px content frame and dark archive. [learn.css](site/learn.css) adds the light masthead, shared colors, action buttons and gateway. [simulator.css](site/simulator.css) handles the record picker and controls. The standalone guide keeps [its original stylesheet](site/explainer.css). Match its palette and shape language when extending the system.
- Keep Guide, Simulator and Research in the same order on the homepage, guide and simulator. On a chapter link keep the masthead visible above the chapter and the step rail below. Test the return paths at mobile and desktop widths. The brand returns home. Research points to the archive. Existing evidence pages retain their direct links to the checker and reproduction steps. Keep text links recognizable and focus visible. Prefer a locally drawn diagram to decorative stock art. Give meaningful diagrams text equivalents.
- Learning headlines use bold Grotesk with compact spacing. Research headings use Instrument Serif with occasional italic emphasis. Body text starts at 16px. Keep prose near 60–72 characters per line. Allow labels to wrap on small screens.

## Color and meaning

| Role | Colors | Application |
| --- | --- | --- |
| Learning | Ink #17122b, periwinkle #b7c1ff, paper #eeedf6 | High contrast type, opening question, work surface |
| Action | Orange #ff9838 | Primary action with ink text, solid outline and offset shadow |
| Evidence | Black #100f0d, ivory #f5efe1, amber #ffa32b | Archive, replay pages and diagrams |
| Simulator | Mint #b5e3c8, peach #ffc6b7, gold #ffe398 | ✓ Public match, × Mismatch, ? Insufficient evidence |

Use the guide’s Ethereum, off-chain and Bitcoin colors for location within its narrative. Use outcome colors only with an explicit text verdict, symbol and reason. A public match cannot establish a private signature, proof, opening or payout.

## Interaction contract

1. Begin with a matching historical example when possible. Keep source facts visible and immutable. A solid, square panel says “On record”. A rounded, dashed panel says “What if?” when edits differ from the original. Restore the original label when they match again.
2. Keep the rule and example close to the controls. Recompute on change and announce the result politely. Show the reason for a known mismatch even if another input is unknown. Keep the evaluation rules separate from the interface.
3. Preserve keyboard navigation, native controls, touch access and an obvious reset. Make the active record visible on narrow screens and provide buttons alongside horizontal scrolling. Never depend on hover or color alone.
4. Link to the evidence and credit the creator. Say which assumptions are simulated. External links are deliberate actions with referrer protection. Keep the exhibit offline and free of trackers, remote fonts, wallets and background requests.

## Before handoff

Follow [SITE.md](SITE.md). Change generated markup in the generator, regenerate from checked fixtures, and inspect the diff. Keep standalone pages separate. Check 320, 390, tablet and desktop widths, actual keyboard operation, mobile selection, reset, match, mismatch and unknown states. Inspect screenshots of the first view and a changed state. Verify local links and source boundaries. Recheck external destinations before publication. Record missing checks explicitly. A local pass grants no permission to publish.
