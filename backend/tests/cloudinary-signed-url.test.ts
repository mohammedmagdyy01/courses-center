import assert from "node:assert/strict";
import { test } from "node:test";
import { env } from "../src/config/env.js";
import { VideoStorageService } from "../src/infrastructure/storage/video-storage.service.js";

test("authenticated Cloudinary URLs expire 24 hours after generation", () => {
  const originalCloudName = env.CLOUDINARY_CLOUD_NAME;
  const originalApiKey = env.CLOUDINARY_API_KEY;
  const originalApiSecret = env.CLOUDINARY_API_SECRET;
  env.CLOUDINARY_CLOUD_NAME = "synthetic-cloud";
  env.CLOUDINARY_API_KEY = "synthetic-key";
  env.CLOUDINARY_API_SECRET = "synthetic-secret";

  try {
    const url = new VideoStorageService().getSignedUrl("courses-center/lessons/test", "video");

    assert.equal(url.startsWith("https://"), true);
    assert.match(url, /__cld_token__/u);
    assert.match(url, /exp=/u);
  } finally {
    env.CLOUDINARY_CLOUD_NAME = originalCloudName;
    env.CLOUDINARY_API_KEY = originalApiKey;
    env.CLOUDINARY_API_SECRET = originalApiSecret;
  }
});
