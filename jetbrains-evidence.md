# JetBrains HTTP Client workflow

IntelliJ HTTP Client 2026.3, build 263.7307.353, ran the local requests in `jetbrains-http-check.http` against Cloudform's Node server. The runtime was JetBrains Runtime 25.0.5.1. The successful JUnit output is `jetbrains-report.xml`.

The first run exposed a missing `X-Frame-Options` response header. The server now sends `SAMEORIGIN`, which permits the same-origin audience preview while protecting the local pages from cross-origin framing. The latest CLI run completed all 15 requests with zero failed tests. The Node server test also checks the header. `jetbrains-report-before.xml` preserves the failing report with the local file path shortened.

To repeat the checks, install the [JetBrains HTTP Client CLI](https://www.jetbrains.com/ijhttp/download/) and its required JDK, then start `node serve.cjs` in one terminal. In another terminal run `ijhttp -V host=127.0.0.1:4173 jetbrains-http-check.http --report` from this folder. Adjust the port if the server prints a different one.

The CLI was used for the request checks and the header fix verification. PyCharm 2024.1.4, build PC-241.18034.82, also formatted `display.html` and `spotter.html` using its command-line formatter. The run scanned and formatted both files. See `pycharm-format-report.txt` for before/after hashes. The workflow used isolated local settings. No graphical IDE session or public submission is claimed.

The PyCharm command-line inspector also checked isolated copies of the three HTML pages for unknown tags and attribute values. It flagged a status role on the audience heading. The status now sits inside the heading, and the targeted follow-up found no product HTML warnings. A deliberately invalid tag was detected in both runs. `pycharm-inspection-report.json` records the scope and display-page hashes. The IDE logged a Python indexing error, so this evidence covers the targeted HTML checks only.

The entry-page response supplies the interaction, print and geometry script paths through HTTP Client global variables. Subsequent requests use those variables. The entry check also verifies the complete game dependency list, stylesheet and script order. The circuit request executes the locally served geometry and circuit modules in isolated CommonJS containers. It checks valid poses, rejects duplicate views and confirms course version compatibility. Response checks also verify security headers. A local fault-injection proxy removed the print script reference, and the Client failed the page check as expected. Additional fault scenarios cover the QR dependency and script order. The fault-check script and logs are in the development workspace.

The entry check also verifies the Spotter screen link. The audience-display check verifies the geometry, rendering and installation scripts. Browser tests cover worker execution and fallback separately.

The local fault proxy also replaced the circuit verifier with a shape-only check. The HTTP Client then failed the duplicate-view assertion. The sanitized failing report is `jetbrains-report-circuit-fault.xml`. The normal report passes the same test. This checks the served code’s behavior, and the browser walkthrough separately checks the interaction.

The poster request executes the served poster module with the circuit’s actual specifications. It checks exact saved pairs and next-pair selection. A fault proxy removed the name check and the Client caught the failure. See `jetbrains-report-poster-fault.xml`.

The entry request also checks that the personal replay module and controls are present. The replay request executes the served module and checks signed slider travel, both pins and incomplete turns. Node tests cover angle wrapping, pin holds and bounded recordings. A browser walkthrough checks replay controls, narrow layout and reduced-motion behavior.

The sculpture export request executes the served STL encoder against a closed tetrahedron, rejects an open surface, and verifies the tetrahedral fallback. An injected fault disabled the fallback and the HTTP Client caught it. The failing report is `jetbrains-report-model-fault.xml`. The entry request checks the booth-reset and sculpture-export controls. The local sample STL was also parsed independently in the development workspace.

The updated pause dialog was included in a fresh PyCharm targeted HTML inspection. The deliberately invalid tag was detected and no product-page findings were reported. The IDE logged indexing errors, so this covers only the targeted HTML checks. Current page hashes are in `pycharm-inspection-report.json`.

The stage countdown, mobile dock, cooperative mode and audience-display link were included in the v13 targeted inspection. The invalid-tag control was detected, with no product HTML findings. Indexing errors remain in the IDE log. An earlier v12 run timed out.

PyCharm Community 2024.1.4 also formatted and inspected the independent Python STL audit and its tests. The first inspection flagged a possibly unbound result after an error exit. The error path now raises `SystemExit` explicitly. The follow-up detected the deliberately unresolved control and reported no findings in the two product files. Formatting left their hashes unchanged. No Python interpreter was configured in the inspection project and IDE indexing errors were logged. The Python tests ran separately. See `pycharm-stl-report.json`.

The independent Python audit also passed for all 12 built-in exported sculptures. `qa-stl-python.cjs` reproduces the corpus check with Node and Python. See `stl-python-corpus.json` for per-piece results. This check does not establish physical printability.

The v15 targeted PyCharm HTML inspection covered the current three pages, including the audience co-design controls. It detected the deliberate invalid-tag control and reported no product findings. Indexing errors were logged, so the result covers the targeted inspections only. Current hashes and limits are in `pycharm-inspection-report.json`.

The independent Python STL audit now covers all 21 sculptures, including the nine audience combinations. See `stl-python-corpus.json` for results. Physical printability remains unverified.

The v16 targeted HTML follow-up covered the setup guidance and audience action placement before the foldable display was added. The deliberate invalid-tag control was detected, with no product findings. The IDE logged indexing errors. See the current hashes in `pycharm-inspection-report.json`.

The v17 HTML inspection timed out during IDE indexing after the foldable display control was added. The v16 report remains historical evidence. Browser and Node checks cover the new control and SVG export.

## Shared booth checks

The optional booth server was tested with JetBrains HTTP Client using `jetbrains-booth-check.http`. All ten requests passed. The checks cover the protocol, board assets, private run token, public state, one spectator design, duplicate rejection, first-pin progress and cancellation. See `jetbrains-booth-report.xml`. Run `node serve.cjs --booth` and use its private address to repeat the checks. The main `jetbrains-http-check.http` remains a separate default-server check.

Browser tests used separate local profiles for two players and a spectator. They verified shared standings and the selected design handoff. These scripted checks do not establish real visitor participation or physical network reliability.

## Crowd ballot and cloud wall

`jetbrains-crowd-check.http` passed ten requests using JetBrains HTTP Client against the local booth. It checks vote retries, a stable tie, changing a vote, invalid tokens, direct-pick conflicts and cancellation. The generated `jetbrains-crowd-report.xml` includes response and handler cases as well as named assertions. Run `workspace/run-booth-http.cjs` with the CLI path, Java home and `--crowd` to repeat it from the workspace.

`workspace/jetbrains-crowd-fault.cjs` injects a duplicate-count response into a loopback proxy. The real HTTP Client rejects it. The failed control report is in `workspace/jetbrains-evidence/fault-check-crowd`. The wall’s counted finishes and SVG export are covered by Node and browser checks. These checks use scripted runs.

## Partner repair contract

The final HTTP Client run also executes the served repair geometry and handoff modules. It checks all three starting pairs, valid transfers, concealed handoffs, and the solved reveal. The sanitized JUnit report records 15 requests with zero failed tests. Browser checks separately exercise both local and two-screen play.

The repair request also checks the reconstructed voxel projection and minimum repair size. A local fault proxy changed the partner verification response and the HTTP Client rejected it. See `jetbrains-report-partner-fault.xml` for the failing control. The independent Node test checks minimum size with a separate search.

### Current partner variants

The IntelliJ HTTP Client 2026.3 report contains 16 named checks with zero failures. The geometry and handoff checks cover all 72 stage and gap combinations. The third-light request verifies equal cell counts, equal top-shadow area, distinct top arrangements and preservation of both original projections. Node tests independently check both roles’ ambiguity, the two-move minimum and first-try accounting. The software projection report covers 288 views. These are automated checks. Visitor outcomes remain unmeasured.
