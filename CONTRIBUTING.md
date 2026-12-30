# Contributing

Use a personal, ungraded practice lesson for manual checks. When reporting a bug, include your Brave version, Pacer version, keyboard layout, input method, reproduction steps and expected result. Remove names, school details, account identifiers and private lesson text from examples and screenshots.

## Propose a change

1. Fork the repository and create a branch for one change.
2. Edit the extension in `typewriter-brave/`. Add a local test for the behavior you changed.
3. Run the test suite from the repository root.

```sh
npm install
npm test
```

4. Load `typewriter-brave/` unpacked in `brave://extensions`. After edits, reload the extension and refresh the practice page.
5. Open a pull request describing the change, tests run and any behavior you could not verify.

Keep settings local. Do not commit private lesson data, credentials, browser profiles, generated ZIPs or installed dependencies.
