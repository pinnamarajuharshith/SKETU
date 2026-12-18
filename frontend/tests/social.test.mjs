import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  REACTION_TYPES,
  SUPPORTED_INDIAN_LANGUAGES,
  extractHashtags,
  extractMentions,
  isSafeMediaUrl,
  isSupportedIndianLanguage,
  isValidReactionType,
  normalizeSeedPost,
  paginateItems,
  validateCommentInput,
  validatePostInput,
} from "../src/social.js";

const frontendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

test("supports all 22 Indian languages and 4 reaction types", () => {
  assert.equal(SUPPORTED_INDIAN_LANGUAGES.length, 22);
  for (const l of SUPPORTED_INDIAN_LANGUAGES) {
    assert.equal(isSupportedIndianLanguage(l.code), true);
  }
  assert.equal(isSupportedIndianLanguage("en"), false);

  assert.deepEqual(
    REACTION_TYPES.map((r) => r.id),
    ["like", "celebrate", "support", "insightful"],
  );
  assert.equal(isValidReactionType("celebrate"), true);
  assert.equal(isValidReactionType("angry"), false);
});

test("extracts trade hashtags and @mentions accurately", () => {
  const sample = "Morning #CNC & #Welding check with @ramesh_k and @suresh.rao #cnc";
  assert.deepEqual(extractHashtags(sample), ["#CNC", "#Welding"]);
  assert.deepEqual(extractMentions(sample), ["@ramesh_k", "@suresh.rao"]);
});

test("blocks javascript: and data: XSS media URLs while allowing https:", () => {
  assert.equal(isSafeMediaUrl("https://cdn.example.com/plant.jpg"), true);
  assert.equal(isSafeMediaUrl("http://localhost:8000/clip.mp4"), true);
  assert.equal(isSafeMediaUrl("javascript:alert(1)"), false);
  assert.equal(isSafeMediaUrl("data:text/html,<script>alert(1)</script>"), false);

  const badPost = validatePostInput({
    text: "Check video",
    mediaType: "video",
    mediaUrl: "javascript:alert(1)",
    language: "hi",
  });
  assert.equal(badPost.ok, false);

  const goodPost = validatePostInput({
    text: "Completed #Welding inspection",
    mediaType: "image",
    mediaUrl: "https://cdn.example.com/weld.png",
    language: "te",
  });
  assert.equal(goodPost.ok, true);
  assert.equal(goodPost.payload.language, "te");
});

test("validateCommentInput and paginateItems enforce bounds", () => {
  assert.equal(validateCommentInput({ text: "   " }).ok, false);
  const okComment = validateCommentInput({ text: "Great shift @ramesh!", parentId: 4 });
  assert.equal(okComment.ok, true);
  assert.equal(okComment.payload.parent_id, 4);

  const page2 = paginateItems([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(page2.items, [3, 4]);
  assert.equal(page2.totalPages, 3);
  assert.equal(page2.hasNext, true);
  assert.equal(page2.hasPrevious, true);
});

test("SocialFeed.jsx renders safely without dangerouslySetInnerHTML", () => {
  const sf = fs.readFileSync(
    path.join(frontendRoot, "src/SocialFeed.jsx"),
    "utf8",
  );
  const app = fs.readFileSync(
    path.join(frontendRoot, "src/App.jsx"),
    "utf8",
  );
  assert.match(sf, /export function SocialFeed/);
  assert.doesNotMatch(sf, /dangerouslySetInnerHTML/);
  assert.match(app, /<SocialFeed/);
  assert.doesNotMatch(app, /Try instant demo|Demo User/);
  assert.equal(normalizeSeedPost({ id: 1, name: "A", title: "B", text: "Hi #CNC" }).id, "seed-1");
});
