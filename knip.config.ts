import { antelopeKnipConfig } from "@antelopejs/tooling-configs/knip";

export default antelopeKnipConfig({
  entry: [
    "test/renewal-probe/index.js",
    ".agents/skills/formal-saved-method-chain/check.mjs",
  ],
  project: [".agents/skills/formal-saved-method-chain/*.mts"],
});
