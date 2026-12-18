import { defineConfig } from "vitest/config";

// The design tooling's tests (`npm run test:film`): the bench kit export and the teaser pipeline. Kept out of `npm test`
// because they need tools the app doesn't: ffmpeg and ffprobe, Playwright's Chromium, the anatomy kit
// (~/.claude/skills/anatomy) and the network (compose loads Geist from Google Fonts). No Firebase emulators.
export default defineConfig({
  test: {
    name: "film",
    environment: "node",
    include: ["docs/design/**/*.test.mjs"],
    // one file at a time: capture.test.mjs's byte-identical frames are timing-sensitive, and several Chromiums and
    // ffmpegs at once on one machine made its frame 0 differ now and then
    fileParallelism: false,
  },
});
