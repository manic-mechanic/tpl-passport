# Contributing

## Branches

- `main` is production. Every push to it deploys [www.librarypassport.ca](https://www.librarypassport.ca).
- `dev` collects the changes for the next release. It deploys to [dev.librarypassport.ca](https://dev.librarypassport.ca), behind Vercel sign-in, where you can try a batch of changes, including on a phone, before it ships.

Both branches are protected and need CI's `validate` check to pass before a PR merges.

## Pull requests

- Branch from `dev` and open the PR against `dev`. Only the release PR goes into `main`.
- Each PR gets its own Vercel preview, and CI runs lint, typecheck, unit tests, a build and the Playwright suite on it.
- Use a title that says what changes for the user or the codebase, in the imperative ("Load What's On events incrementally"). The release notes list PRs by title.
- Link the issue the PR closes (`Closes #123`).
- Don't change `package.json`'s `version` in a feature PR. It's bumped once per release.
- Merge with a merge commit (see [Merge method](#merge-method)).

Dependabot opens its PRs against `dev` too. Its minor, patch and GitHub Actions updates merge on their own once `validate` passes. Majors wait for a person. Security updates go to the repo's default branch.

## Versioning

Versions are dates, in the form `YEAR.MONTH.N`:

- `YEAR` and `MONTH` are when the release ships. Write the month without a leading zero: March is `3`, not `03`.
- `N` counts the releases in that month, starting at `0`. The first release in December 2026 is `2026.12.0`, the next is `2026.12.1`, and the first in January is `2027.1.0`.

`package.json` only accepts versions with three numbers and no leading zeros, which is why the day isn't in the version: the release's tag date records it. `package.json`'s version is sent with every Sentry event and PostHog event as `app_version`, so an error or a metric change shows which release, and so which month, it came from.

## Releases

A release is one PR from `dev` into `main`:

1. On `dev`, open a PR that sets `version` in `package.json` and `package-lock.json` to the new version, with `npm version 2026.12.0 --no-git-tag-version` (for example). Title it `Release v2026.12.0`. Merge it into `dev`.
2. Open a PR from `dev` into `main` with the same title.
3. Merge it with a merge commit.

When it merges, [`.github/workflows/release.yml`](.github/workflows/release.yml) tags the merge commit with `v` and the version (`v2026.12.0`) and creates a GitHub release whose notes list the PRs merged since the previous tag. If that version is already tagged, the workflow creates nothing and warns that the version needs a bump. The first release moves from the untagged `1.1.0` to the date scheme.

To undo a bad release, roll back to the previous production deployment in Vercel, then fix it on `dev` and ship the fix as the next release. If a fix has to go straight into `main`, merge `main` back into `dev` afterwards so the two don't diverge.

## Merge method

Use **merge commits** for feature PRs and for the release PR.

- For the release PR, a merge commit keeps every `dev` commit in `main`'s history, so `main` never has a commit `dev` lacks except the merge itself, and the next release PR has no conflicts. A squash or rebase gives `main` new commits with the same changes, so `dev` and `main` diverge and every later release PR conflicts.
- For feature PRs, a merge commit matches what the repo has done so far and what Dependabot's auto-merge uses (`gh pr merge --auto --merge`), and the generated release notes list PRs whichever method is used.
