# WebGL shadow checks

An isolated Chrome run with a software WebGL backend rendered the nine original sculptures and three Matchday sculptures. The test read back each mesh at 0°, 45°, 90° and 135° and compared the pixels with the game’s geometric projection.

The 48 readbacks had a minimum blurred projection similarity of 0.9901. The lowest raw overlap with a target at the two certified views was 0.9067. Per-piece values are in `render-evidence.json`.

The check uses `CloudMesh.renderer({allowPerformanceCaveat:true})`, uploads each `CloudMesh.build(front,side)` mesh, and calls `readMask(angle)`. `Cloudform.project`, `similarity` and `softShadowSimilarity` calculate the comparison. The two target masks come from `Cloudform.silhouettes` and `Cloudform.customSilhouettes` for the Matchday specifications.

This is a software WebGL check on one browser environment. Physical GPU behavior and physical prints remain unverified. The development workspace also tests forced context loss and completion on the Canvas fallback.
