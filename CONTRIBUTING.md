# Contributing to POS

Thank you for considering contributing to POS! We welcome bug reports, feature suggestions, documentation improvements, and code contributions of all sizes.

---

## Before You Start

- Check the [issue tracker](https://github.com/Elvismathu/POS/issues) to see if your bug or feature request already exists.
- For large changes, open an issue first to discuss your approach before writing code.
- Read the [Code of Conduct](CODE_OF_CONDUCT.md) — all contributors are expected to follow it.

---

## Development Setup

**Prerequisites:** [Node.js 18+](https://nodejs.org)

```bash
# 1. Fork and clone
git clone https://github.com/Elvismathu/POS.git
cd POS

# 2. Install dependencies
npm install --legacy-peer-deps

# 3. Run in development mode
npm start

# 4. Run tests
npm test

# 5. Bundle CSS/JS assets (after changing source assets)
gulp
```

---

## Making a Contribution

1. **Create a branch** from `main`:
   ```bash
   git checkout -b fix/my-bug-fix
   # or
   git checkout -b feat/my-new-feature
   ```

2. **Make your changes** and test them thoroughly.

3. **Commit** with a clear message following [Conventional Commits](https://www.conventionalcommits.org/):
   ```bash
   git commit -m "fix: correct currency symbol in analytics charts"
   git commit -m "feat: add CSV export to analytics dashboard"
   git commit -m "docs: update installation guide"
   ```

4. **Push** to your fork:
   ```bash
   git push origin fix/my-bug-fix
   ```

5. **Open a Pull Request** against the `main` branch of this repository.

---

## Pull Request Guidelines

- Keep PRs focused — one fix or feature per PR.
- Add or update tests if your change affects logic.
- Update the relevant docs (README, QUICK_REFERENCE, CHANGELOG) if needed.
- Ensure `npm test` passes before submitting.
- Screenshots are appreciated for UI changes.

---

## Commit Message Format

```
type: short description (under 72 chars)

Optional longer explanation. Explain WHY, not what (the diff shows what).

Fixes #123
```

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

---

## Reporting Bugs

Use the [bug report template](.github/ISSUE_TEMPLATE/bug_report.md) and include:

- Your OS and version
- Steps to reproduce
- Expected vs actual behaviour
- Screenshots if applicable

---

## Project Structure

```
POS/
├── api/              # Express API routes
├── assets/js/        # Frontend JavaScript
├── assets/css/       # Stylesheets
├── installers/       # Squirrel install handlers
├── .github/          # Issue templates & CI workflows
├── start.js          # Electron main process
├── server.js         # Express server
├── index.html        # Main application UI
└── analytics-modal.html
```

---

## License

By contributing you agree that your work will be licensed under the project's [MIT License](LICENSE).
