# Cloudform

For the event booth, run `npm run booth` from this folder and open the printed local address. Choose **Repair together** to pass one device between two players. Choose **Connect two screens** to host or join a room on a trusted private network. **Other activities** opens solo play, the studio and the gallery.

After a partner repair, open **Same shadows, different shapes** to compare two discrete arrangements of a horizontal row. Choose **Edit cells** to try an arrangement and see which front or side columns are missing. The top view labels both axes. Cells can be disconnected, and the shaded sculpture remains an illustrative surface.

After the third repair, choose **Final light · Match the top shadow** for an optional challenge. Two voxel studies share the repaired front and side shadows. Match the target shadow from above to choose the correct study. The coordinate description provides a text alternative. This challenge does not change the team’s first-try score.

After all three repairs, **Download team card** saves a local PNG with the six repaired shadows, illustrative visual hulls and the actual first-try results. No name or upload is required. A rematch starts a new card.

Cloudform is a local browser mini game for a Cloud9 event booth. Visitors rotate a sculpture until its live shadow aligns with a cloud, pin the view, then find the trophy or skyline. Completed pieces fill a gallery on that device. The studio lets visitors create and play their own pairs.

## Run locally

Use Node.js 22 or newer. From this folder, run `npm start` and open the local address printed in the terminal. Run `npm test` to execute the packaged tests. The project has no npm dependencies, so installation is unnecessary. The same commands work as `node serve.cjs` and `node --test`.

JetBrains IDEs with Node.js support can recognize the scripts in `package.json`. The HTTP Client requests are in `jetbrains-http-check.http` and use the `local` environment in `http-client.env.json`.

## Play

Select **Watch the reveal** for a five-second preview of the current pair. The preview shows its solution, so the following round is unranked. Start a new pair to set a booth record.

Open `index.html` in a current browser. No build, account, network connection or external assets are required. If local storage is unavailable, the gallery lasts for the current session.

For the audience display, run `node serve.cjs` from this folder and open the printed local address. In the booth gallery, select **Open audience display** and move that tab to the second screen. Keep both tabs in the same browser profile and on the same address. During play the display follows the rotating sculpture and shows the current match. Spotter rounds hide the audience match meter. The display also shows the target pair, top three booth times and saved gallery. It uses local browser storage and does not synchronize across devices. A worker renders the live view on a served site. File mode uses a slower local renderer. Press Ctrl+C in the terminal to stop the server.

Select **Start round** or begin rotating to play. The countdown appears beside the stage and in the mobile action dock. Open **Preview, collections & circuit** for collection options. Drag the stage, use the rotation slider, or use the arrow keys. Shift + arrow moves faster. Pin each view when shadow match reaches 90%. A hint gives the direction to turn. Practice mode removes the 45-second timer. The gallery supports replay, PNG export and confirmed clearing.

Choose **Together on one screen** for an untimed cooperative round. One player rotates while a partner watches the match and calls Pin at 90%. This mode needs no second screen and does not enter solo records. A live status region exposes timed starts and the 10- and 5-second warnings to screen readers.

Open **Audience display** beside the stage heading on desktop, or from the booth gallery on a small screen. It opens in a new tab on the same device and browser profile.

Select **Pause round** to stop the clock or end the current turn. Resuming marks the round assisted and excludes it from timed records. Ending a duel or circuit returns to free play. The sculpture has fine engraved contours on both the WebGL and canvas renderers.

When a pair is completed, the audience display briefly turns the sculpture from its first projection to its second and shows the live shadow. It then returns to the installation. Reduced-motion settings skip this animation. The contour finish is rendered shading and does not change the exported STL geometry.

Choose **Start Cloud Cup duel** under Play mode to take turns on the same Cloud Cup. Each player starts at the same angle and has 45 seconds. The audience display shows the local scores. Help, a paused dialog or leaving the tab marks the duel assisted. Ties use the displayed tenth of a second. Player 2 may have watched the first turn. Duel attempts stay out of solo standings and pilot reports.

After a completed round, select **Replay your turn** to watch the recorded rotations and both pinned shadows. Play, pause, restart or scrub the time-compressed replay. Reduced-motion mode starts paused. The bounded recording stays in memory for the current result and is not shared or saved.

Open **Make a physical keepsake** on the result to rotate the preview and export a binary STL. Coordinates use millimetres and the largest dimension is 80 mm. The exporter checks closed edges, consistent winding and a single connected surface. It uses a conforming tetrahedral surface when the surface-net mesh has ambiguous edges. A slicer should still check the mesh, orientation and supports. A distant light aimed along each horizontal axis can approximate the two shadows. No physical print has been verified.

For an unattended station, open **Booth gallery**, expand **Booth settings** and enable **Reset after inactivity**. After 90 idle seconds the station warns for 25 seconds. Keep playing to extend the session or reset immediately. The reset returns to the first pair and preserves saved pieces and scores. The setting is off by default and stays on this device when browser storage is available.

The matchday sequence pairs clouds with a trophy, controller and medal. Select **Original collection · Cloud + Skyline** to switch to the skyline collection. All three matchday forms are available in the studio. Use `?collection=originals` to open the skyline collection directly.

After completing the first matchday pair, select **Run matchday circuit** to play all three in order. The scorecard totals active play time across the three 45-second rounds and can be saved as a PNG. Hints, outlines and pauses mark the run assisted. Only complete unassisted circuits set the separate local circuit best. Exit at any time to return to free play.

After an unassisted circuit, **Challenge a friend** provides a code for the three split times and pinned poses. Paste it into **Enter code** on another device to race those splits. A hosted HTTPS version can also generate a link and QR code. Open **Inspect shared pinned shadows** to see the reconstructed poses. The game checks their geometry against the pin rules. Times and actual play remain self-reported and unverified. Course 2 varies the starting angle across the three legs. Older codes use the original course and retain separate local bests. Shared targets do not change local standings.

After a Matchday win, the result shows progress toward the Cup, Controller and Medal pairs and names the next pair in the main action. The booth gallery’s **Matchday poster** shows the same progress. Once all three are saved, export the complete poster as a PNG. One player can complete the set.

On narrow screens the active target, match percentage and action stay in a compact row at the bottom. After a result, the next sculpture loads after 30 seconds of inactivity. Inspecting result controls, keyboard focus and open dialogs hold the result in place.

Choose **Team relay** in Play mode before starting to share a sculpture between two players. Player 1 pins the cloud, then the clock waits until player 2 selects **Player 2 ready**. Player 2 finds the trophy or skyline. Relay rounds add completed pieces to the gallery and stay out of solo standings and the solo session report.

Choose **Spotter** and open the spotter screen. Move that tab to a second display on the same computer, using the same browser profile and site address. The operator rotates the sculpture while the partner compares the target with the live shadow and calls “Pin.” Spotter rounds are untimed and unranked. If the screen disconnects, the game restores ordinary practice controls. This mode requires two screens and shared local storage.

Open the **Audience display** from the booth gallery to show a 3D installation of up to five featured sculptures. The gallery below retains every collected piece and the booth times. Select **Show shadows** to view the current pair. Active rounds automatically show their target shadows.

The booth report includes a separate relay summary and CSV. It counts ended rounds and resumed handoffs, and measures the wait between the cloud pin and the ready action. Waits over five minutes are omitted from the median. A ready action does not verify that two different people played.

After solving a sculpture, select **Save this print** to download a 1400 × 900 PNG of its two shadows. The print is generated on the device and includes the piece name.

A browser-recognized standard gamepad can rotate with the left stick or D-pad. The bottom face button starts or pins, the top button requests a hint, and the right button pauses play or closes a dialog. The bottom button also resumes a paused round. Either upper shoulder button slows rotation for fine control. Connect the controller and press a button to let the browser detect it. Other layouts can use the keyboard or pointer.

During play, **Outline guide** draws the target contour over the live shadow. Using the guide or a hint removes the round from timed standings.

Select **Start text-guided practice** for an untimed round with spoken-status text. **Text guide** can also be enabled during play. It announces the match percentage and turn direction after rotation settles. Arrow keys turn 2 degrees and Shift plus arrow turns 10 degrees. Text-guided rounds are assisted and do not enter timed standings.

The stage guide shows both target shadows before play. Completing a pair produces a small print of the two views. Timed, unassisted rounds enter the five fastest anonymous booth times for each sculpture on this device. Select **Race this sculpture again** on the result screen to retry from the same starting angle. Hints, practice and opening a dialog during play disable record tracking. Booth times can be cleared with confirmation. Optional sound provides short cues for alignment and completion.

Select **Create a pair** to choose cloud and city forms, move their peaks, select a glaze and name the piece. Add or cut clay on either preview to draw your own details. Use the brush controls and drag, or focus a canvas and use arrows and Space. Undo and reset are available. Solve the pair to save it locally. Up to twelve distinct studio designs can be stored alongside the nine original pieces.

The gallery’s **Booth session report** records up to 100 ended timed rounds on the device. It shows completion counts, median completion and first-pin times, help use and pauses. After a timed completion, visitors may answer an optional “Would you play again?” prompt. The report shows responses and the number of prompts offered. The CSV includes per-round details. Older rounds retain their outcomes with blank detail fields. Practice rounds are excluded. Closing the browser mid-round does not record an outcome. The report contains no names.

After a solve, select **Share this challenge** to copy a portable code. On a hosted HTTPS site, the game also offers a link and, for shorter drawings, a scannable QR code. A short hosted link is included as a QR on the saved print. Open a link or paste a code using **Enter code** to play the same sculpture. Custom codes contain the piece name and drawing. The game creates codes locally and sends no drawing to a sharing service.

## Implementation

- `geometry.js` generates nine named pairs across three cloud and skyline profiles and constructs their common visual hull.
- `surface.js` extracts a smooth surface from the two silhouette fields.
- `mesh.js` renders the mesh in WebGL. `software.js` provides a shaded Canvas rasterizer when WebGL is unavailable, reports a known software driver, sustains slow frames, or loses its context. Browser selection is best effort. Use `?renderer=canvas` to choose Canvas or `?renderer=webgl` to request WebGL for diagnostics. The [shadow readback report](render-evidence.md) records 48 software WebGL checks.
- `records.js` validates local bests, first-view splits and anonymous booth standings.
- `replay.js` records bounded local angle samples and pin events, then interpolates the personal replay.
- `kiosk.js` supplies the inactivity clock for the optional booth reset.
- `model-export.js` checks the sculpture surface and writes a binary STL for a local slicer.
- `storage.js` preserves compatible results when upgrading the original gallery designs. Earlier data remains in the previous storage keys.
- `gamepad.js` translates standard controller input into rotation and button actions.
- `stage.svg` provides the original engraved stage backdrop.
- `display.html`, `display.js` and `display.css` provide the audience view. `installation.js` composes its featured 3D exhibition from the game’s meshes. `installation-worker.js` builds and rasterizes sculptures in a background worker when available. The display caches images and falls back to local rendering if the worker fails. `serve.cjs` serves the static files locally.
- `app.js` runs the interaction, live shadow, timer, reveal, gallery and local persistence.
- `style.css` provides responsive layouts and reduced-motion behavior.
- `postcard.js` renders a high-resolution PNG of a completed pair.
- `commission.js` renders the local Matchday poster after the three named pairs are saved.
- `circuit.js` validates shared circuit poses against the projection and course rules.
- `share.js` validates and encodes portable challenge codes. `qrcode.js` generates QR codes locally using the MIT-licensed [QR Code Generator](https://github.com/kazuhikoarase/qrcode-generator). Its license is in `qrcode-LICENSE.txt`.
- `jetbrains-http-check.http` contains the HTTP Client integration checks. See `jetbrains-evidence.md` and `jetbrains-report.xml` for the verified workflow and results.

The surface extractor uses the established Surface Nets method. The project implementation was written locally. The [Surface Nets reference](https://github.com/mikolalysenko/surface-nets) helped inform the geometry review.

The live shadow comes from the rendered sculpture. The match meter compares blurred geometric projections with the target and caps the score by distance to the certified orientation. The geometric hull approximates the smoothed rendered surface. Automated tests check projections and mesh structure. The gallery is local to one device and does not synchronize across booths.

## Verify

With Node.js 22 or newer, run from this folder

```sh
node --test
```

The game was also checked with a Chromium walkthrough covering two completed sculptures, gallery reset, a narrow layout, audience synchronization and simulated standard controller input. Physical controller testing remains outstanding. The development workspace contains the browser test and recording scripts.

## Competition evidence

This is a Category 3 event mini game. The JetBrains HTTP Client CLI verified the local server and caught a missing frame-protection header, which was fixed and retested. PyCharm’s command-line formatter formatted the audience and spotter pages. See `jetbrains-evidence.md`, `pycharm-format-report.txt` and `AI_SHOWCASE.md` for the workflow. Public demonstration links remain owner steps. No deployment or external analytics are included.

## License

MIT. See `LICENSE`.

## Independent STL audit

The optional Python 3 audit parses a binary STL in millimetres. It checks finite values, triangle winding, closed edges, connected surfaces, vertex links and positive signed volume. It does not check self-intersections, print supports or physical printability.

```sh
python verify_stl.py path/to/export.stl
python -m unittest discover -s . -p test_verify_stl.py
```

PyCharm inspected the audit and its tests with a deliberately unresolved name as a control. See `pycharm-stl-report.json` for hashes and limitations.

To regenerate and independently audit all 12 built-in sculptures, run `node qa-stl-python.cjs path/to/python`. An optional second argument writes a JSON report. The checked run is in `stl-python-corpus.json`. It covers the built-in collection and Matchday circuit. Custom sculptures and physical printing need separate checks.

## Audience co-design

During a solo round, open the audience display in a second tab on the same device and browser profile. An audience member can choose one of three clouds and one of three second shapes, then send the design once for that round. After completing the round, the player can accept the design. The resulting pair is generated locally. The two tabs must share the same address and browser storage.

The independent Python audit covers the 12 built-in sculptures and all nine audience combinations. It checks mesh topology, connectivity, winding and volume. Physical printing, self-intersections and support requirements still need separate checks.

The completed piece’s **Make a physical keepsake** panel also exports a foldable SVG display. Print it at 100% scale, check the 50 mm mark, cut the solid outline and fold the dashed center to 90 degrees. The two panels show smooth vector outlines of the target shadows.

## Shared booth on a private network

Expand **Invite spectators** on the player device. Choose the network address used by spectators and scan the QR or open the link. The invitation points to the active run when available. On a loopback address the game offers detected private addresses for phone access. Check the host firewall and network isolation before the event.

Spectators preview the proposed 3D sculpture and can cast or change an anonymous vote while the player finishes. The pair with the most votes becomes the offered next sculpture. Ties use a stable draw from the run ID. The board retains ten recent crowd choices until the server stops. A spectator can also send one design directly before voting begins. Votes are unverified and the server cannot establish one vote per person.

Run `node serve.cjs --booth` from this folder on the booth host. The terminal prints local addresses. Open the same printed private IPv4 address and port on each player and spectator device. Use **Start shared sprint** on a player device and **Open live booth board** on the spectator device. Spectators can send one pair of shapes to an active run. After finishing, the player can accept that design. The board lists the fastest completed runs on the same course.

The default `node serve.cjs` binds to loopback and disables the shared API. The flag binds to local network interfaces. Use it only on a trusted private event network. The API checks private peer and host addresses and rejects cross-origin requests. The HTTP connection is unencrypted, so other people on that network may see or interfere with traffic. Do not expose it to the internet. The server stores anonymous run labels, times and bounded shape choices in memory until restart. No accounts or names are requested.

The server measures elapsed time, records the first valid pin during play and checks that both final poses match the run. Progress and finish requests can retry once after a connection failure without duplicating a result. Network latency affects the time. The server cannot verify that a human played, and client automation can still submit a valid run. The board is intended for friendly booth play. The portable file and static-host edition retain local play and do not provide the shared server.

For a supervised event, run `npm run booth` in an interactive host terminal. After personally observing an entire unassisted run, type `witness Run 01` using its displayed label. Type `undo Run 01` to remove the mark. The board offers a host-witnessed filter. Only the host process can set these marks. They are operator attestations and depend on the host’s observation. They reset when the server stops.
# Shared cloud wall

With `node serve.cjs --booth` on a trusted private network, open the live board and choose a design for a shared run. Spectators can vote through the player’s invitation. Each completed run with a selected design fills its position on the nine-design cloud wall. The board exports the current artwork as SVG. Counts reset when the server stops and do not verify human participation.

## Shadow choreography

Choose **Follow a shadow** to follow an eight-second moving projection. Record a movement to share its code, or load another visitor’s code. Slow practice plays at half speed. The displayed match measures shadow overlap. Similar projections can match at different angles.

Choose **Start live two-player** for a leader and follower with independent controls. A and D turn the leader’s sculpture, and left and right arrows turn the follower’s. Both players can use sliders. A moving leader can save the performance as a code for the next pair.

## Shadow repair

Open **Repair shadows** on the first screen. Move one square between rows in the same view. Both views must contain ink at exactly the same heights. A solved pair shows an illustrative smooth rendering of the verified discrete visual hull. The volume can be disconnected and physical stability is untested.

After three pairs, an optional question presents three new pairs. Before play, visitors can also opt into a paired check using a different form. Choices are shuffled and pre-check feedback is deferred until after play. Answers and skips stay in the open tab, with no names or timings. Save the session CSV or clear it. The forms are logically validated and uncalibrated. Repeatable, self-selected checks cannot establish visitor learning on their own.

Choose **Repair with a partner** before moving ink to open untimed pass-and-play. Each role sees its own projection. Pass the device behind the handoff screen, describe occupied rows and check the shared result. The other projection is revealed on completion. Players must look away during handoff. The app cannot verify that two people participated.

The solved view includes a turnable illustrative 3D surface and the exact editor grids. Run `node qa-partner-projections.cjs` to compare software-rendered orthographic silhouettes with the expanded grids. The recorded 12 checks cover three puzzles, two solutions per puzzle and both angles. The minimum sampled intersection over union was 0.9538. See `partner-projections.json`. The check covers this software rasterizer and sampled solutions. Physical stability and human outcomes remain unverified.

### Two-screen partner repair

Start the private booth server with `node serve.cjs --booth`. Open the reported private-network address on both devices. Choose **Connect two screens** on the booth welcome, or open **Other activities**, then **Repair shadows** and **Connect two screens**. One player hosts a room and the other enters the eight-character code. Each screen receives its own projection. Both can move ink and check for conflicting rows. The host advances the pair.

Rooms live in server memory for up to 15 minutes. Inactive screens release their access after 60 seconds. Closing the host room ends it for both players. The guest can leave and a new guest can join. A stale move may need to be repeated after the other player changes the pair.

Use a trusted private network. The local HTTP connection is unencrypted, and the room code allows the first person who enters it to join. The role secret is held in the open tab. This mode does not verify identities or participation. Physical LAN behavior and visitor outcomes remain untested.
# Typography and offline use

Cloudform bundles Atkinson Hyperlegible Next for interface text and headings. The font is served locally and embedded in the portable edition. Its SIL Open Font License is in `atkinson-OFL.txt`.

