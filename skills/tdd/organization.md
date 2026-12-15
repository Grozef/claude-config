# Organizing Tests

Where tests live decides whether the next person finds the one that covers a rule, or writes a second one.

## Layout

- **By feature or screen, not by review round.** A file named after the pass that produced it (`review-2.spec.ts`, `fixes-lot-3.spec.ts`) mixes unrelated rules and hides duplicates. Name files after what they cover (`cart`, `loyalty`, `staff-orders`). Renaming an existing suite is a refactor: agree on it first, and prefer a light version (rename, merge duplicates) over redistributing every test.
- **Shared data and helpers in one `support/` folder.** One HTTP mock helper, one JSON response builder, one set of fixtures (users, restaurants, dishes) shaped from the real API. A helper copied into twelve files drifts: different defaults, different null handling.
- **Global helpers have distinctive names.** In frameworks where test helpers are global functions (Pest, plain Jest setup files), a generic name (`reward`, `ledger`, `activity`) in two files is a fatal collision: put shared ones in the setup file, keep file-local ones specific.

## Names

- **The name states what is proven.** "the cart says online payment is coming soon when the build has no key" beats "cart payment". When a mutation shows the test proves less than its name, rename it.
- **Traceable IDs at the head.** When tests implement a specification (CDC, user stories, audit findings), put the ID first (`T-F04-03 ...`, `A106 ...`) so a grep finds every test for a requirement. A test that only guards a requirement without measuring it must not carry its ID alone (`Margin T-F01-03: ...`, not `T-F01-03 ...`).
- **Prefixes stay distinct from spec IDs.** Findings from design critiques or reviews get their own prefix (`C4-F21`), never the same shape as functional IDs (`F12` the feature vs `F12` the finding).

## Before adding a test

`grep` the rule's ID and its key words across the suite. If a test already covers it, strengthen that one (and prove it by mutation) instead of adding a second.
