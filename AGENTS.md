# Rules for AI agents

Read `README.md` for commands and `docs/HANDOFF.md` for how the site works.

## Tests

In December 2026 the suite was cut on purpose from 326 to 144 tests (#68). The small number is a decision, not a gap. Do not restore deleted tests from git history and do not add tests to raise coverage.

Add a test only when both are true:

- It guards something a visitor would notice, or privacy, links, or the build. A fixed bug usually qualifies.
- No existing test would catch it. Extend an existing test before writing a new one.

A new test must fail on the broken code and pass on the fix. Check both.

Do not add:

- The same check for every page, language, theme and screen size. One phone and one computer, one language each, is enough unless the code differs.
- Pixel or palette snapshots, exact alignment, animation curves and timings.
- Tests of implementation details, or a unit test that repeats a browser test.
- Tests that depend on the speed of the machine. Wait for a state, not for a time.

These are left without tests on purpose. Look at them by eye after changing them:

- the door wave between Business and Creative;
- how long the wheel runs on and where it brakes;
- turning the phone and the laptop by hand;
- exact alignment of the two headers, the fit of labels on unusual screens.

Do not delete or weaken a test only to make CI green. If a test looks unnecessary, say what would go unnoticed without it.

