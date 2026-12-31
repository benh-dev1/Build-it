# Build it

## What the project is
- A web app that shows two pictures of the human body, front and back, and each muscle group is clickable.
- Clicking a muscle shows the 3 most effective exercises for it.
- Clicking an exercise plays a short demo video of how to do it.
- A level filter (beginner / advanced) filters the exercise list.

## Stack and commands
- The app is built with plain HTML, CSS and JavaScript. No framework (like React) and no external libraries.
- The human figure is an SVG file. Each muscle group is a separate shape with an id and a `data-muscle` attribute.
- The app has a JSON file (`data/exercises.json`) that maps each muscle group to its exercises.
- App logic is separate from the SVG, so it can be tested without a browser.
- Run tests with `node --test`. It uses Node's built-in test runner, no packages to install.
- Use Playwright only for tests (the browser click check). Never use it inside the app.
- GitHub Actions runs the automatic checks on every PR.
- To view the app locally, serve the folder with a simple local server (opening index.html directly may block reading the JSON).
- We use Islo to run the factory and the lines.
- Never choose or change a deploy service on your own.

## Folder structure
- `index.html`, `styles.css`, `app.js`: the app itself.
- `exercises.js`: a function that gets a muscle group name and returns its exercises.
- `data/exercises.json`: muscle groups, exercises, levels and short instructions.
- `videos/`: the exercise demo videos, stored inside the repo.
- `tests/`: unit tests and regression tests.
- `checks/`: the browser click check and `checks/expected_mapping.json` (the correct answers). Read only for agents.
- `version.json`: written at deploy time, holds the running version id.
- `.github/`: GitHub Actions settings.

## Data rules
- There are exactly 6 muscle groups: back, legs, chest, biceps, triceps, abs.
- Each group has exactly 3 exercises, 18 in total.
- Each exercise belongs to one group only, by its primary muscle.
- Each exercise has exactly one level: `beginner` or `advanced`.
- Chest, biceps and abs are clickable on the front view only. Back and triceps on the back view only. Legs on both views.
- Every exercise has a video file in `videos/`. No YouTube or external links.
- Tests compare the app data to `checks/expected_mapping.json`, read only.

## Never do
- Never edit anything in `checks/`, including `checks/expected_mapping.json`.
- Never touch `.github/` without approval.
- Never weaken, skip or delete existing tests. Adding new test files is allowed.
- Never merge or push to `main`. Every change goes on a separate branch with a PR.
  - Exception: the build-it-prod-guard rollback may merge a revert PR to `main` only when all of these are true:
    - The branch is named exactly `revert/pr-<N>`, where N is the merged PR that broke production.
    - The PR body contains `<!-- islo:build-it-prod-guard -->`.
    - Both CI checks, `test` and `click-check`, passed on the PR.
    - The PR is a clean `git revert` of that PR's merge commit, with no other changes.
    - Test changes are allowed only when they exactly undo the broken PR's test changes (remove tests it added, restore tests it changed or deleted). No other test may change.
  - Any other agent or PR: the rule above still applies, with no exceptions.
- Never add a framework, library or package without approval.
- Never print secrets, keys or tokens.

## Definition of done
- All tests pass with `node --test`.
- Every new behavior has a new test.
- Every bug fix has a regression test.
- Errors are shown clearly to the user, never as an empty list.
- The PR explains what changed and how it was tested.