# Cloudform’s AI-assisted development workflow

Cloudform turns two compatible silhouettes into a rotating sculpture for a short event game. The development workflow paired Codex-assisted implementation with local tests and JetBrains tools. The source and evidence are included here so the steps can be inspected.

## A failed check led to a fix

The IntelliJ HTTP Client ran `jetbrains-http-check.http` against the local server. Its first run found a missing frame-protection header. The server was updated to send `X-Frame-Options: SAMEORIGIN`, and the request checks passed on the next run. The original failing report is `jetbrains-report-before.xml` and the current passing report is `jetbrains-report.xml`.

The request checks also execute the served geometry, circuit and poster modules. Fault-injection runs disabled pose validation and poster name matching. The Client caught both faults. The corresponding failing reports are included with the source.

## Companion pages in PyCharm

PyCharm 2024.1.4’s command-line formatter formatted `display.html` and `spotter.html`. The run scanned and formatted both files. `pycharm-format-report.txt` records the tool version, options and before/after file hashes. Browser checks then exercised the companion pages. The formatting run used isolated local settings.

The command-line HTML inspector flagged the status role on an audience heading. The status moved inside the heading, and a follow-up inspection cleared the targeted warning. An intentionally invalid page confirmed the inspection ran. `pycharm-inspection-report.json` records the results and limitations. The IDE also logged a Python indexing error during startup, so the report covers the targeted HTML checks.

## What the checks establish

Run `npm test` from the source folder for the packaged Node tests. Start `node serve.cjs` and follow `jetbrains-evidence.md` to repeat the HTTP Client checks. The game’s browser walkthroughs and rendering checks were scripted. Visitor outcomes still require a real booth pilot.
