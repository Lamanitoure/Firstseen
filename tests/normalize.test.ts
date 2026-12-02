import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/core/config";
import {
  normalizeUrl,
  resolvePlatformEmbedUrl,
  resolvePlatformThumbnailUrl,
} from "../src/core/normalize";

const config = loadConfig();

test("normalizes TikTok mobile URLs and strips tracking params", () => {
  assert.equal(
    normalizeUrl("https://m.tiktok.com/@demo/video/123/?is_copy_url=1#frag", config.platforms),
    "tiktok.com/@demo/video/123"
  );
  assert.equal(
    normalizeUrl("www.tiktok.com/@demo/video/123/", config.platforms),
    "tiktok.com/@demo/video/123"
  );
});

test("normalizes YouTube watch and youtu.be shortlinks identically", () => {
  assert.equal(
    normalizeUrl("https://youtu.be/demo4?t=12", config.platforms),
    "youtube.com/watch?v=demo4"
  );
  assert.equal(
    normalizeUrl("https://www.youtube.com/watch?v=demo4&feature=share", config.platforms),
    "youtube.com/watch?v=demo4"
  );
  assert.equal(
    normalizeUrl("https://m.youtube.com/watch?v=demo4", config.platforms),
    "youtube.com/watch?v=demo4"
  );
});

test("normalizes twitter.com aliases to x.com", () => {
  assert.equal(
    normalizeUrl("https://twitter.com/user/status/999?s=20", config.platforms),
    "x.com/user/status/999"
  );
  assert.equal(
    normalizeUrl("https://mobile.twitter.com/user/status/999", config.platforms),
    "x.com/user/status/999"
  );
});

test("rejects invalid or empty URL strings", () => {
  assert.equal(normalizeUrl("", config.platforms), null);
  assert.equal(normalizeUrl("not a url", config.platforms), null);
  assert.equal(normalizeUrl("localhost", config.platforms), null);
  assert.equal(normalizeUrl(null, config.platforms), null);
});

test("resolvePlatformThumbnailUrl and resolvePlatformEmbedUrl require a matching platform host", () => {
  assert.equal(
    resolvePlatformThumbnailUrl("https://en.wikipedia.org/wiki/Astronomia_(song)", "youtube", config.platforms),
    null
  );
  assert.equal(
    resolvePlatformEmbedUrl("https://www.bbc.com/news/entertainment-arts-20213301", "youtube", config.platforms),
    null
  );
  assert.equal(
    resolvePlatformThumbnailUrl("https://youtu.be/dQw4w9WgXcQ", "youtube", config.platforms),
    "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
  );
});
