import assert from "node:assert/strict";
import { test } from "node:test";
import { env } from "../src/config/env.js";
import { VideoStorageService } from "../src/infrastructure/storage/video-storage.service.js";

test("Cloudinary media URLs use standard authenticated signing in development and production", () => {
  const originalNodeEnv = env.NODE_ENV;
  const originalCloudName = env.CLOUDINARY_CLOUD_NAME;
  const originalApiKey = env.CLOUDINARY_API_KEY;
  const originalApiSecret = env.CLOUDINARY_API_SECRET;
  env.CLOUDINARY_CLOUD_NAME = "synthetic-cloud";
  env.CLOUDINARY_API_KEY = "synthetic-key";
  env.CLOUDINARY_API_SECRET = "synthetic-secret";

  try {
    for (const nodeEnv of ["development", "production"] as const) {
      env.NODE_ENV = nodeEnv;
      const service = new VideoStorageService();
      const videoUrl = service.getSignedUrl("courses-center/lessons/test", "video");
      const imageUrl = service.getSignedUrl("courses-center/payment-proofs/test", "image");

      assert.equal(videoUrl.startsWith("https://"), true);
      assert.match(videoUrl, /\/video\/authenticated\//u);
      assert.match(new URL(videoUrl).pathname, /\/s--[A-Za-z0-9_-]+--\//u);
      assert.match(videoUrl, /courses-center\/lessons\/test/u);
      assert.equal(videoUrl.includes("__cld_token__"), false);

      assert.match(imageUrl, /\/image\/authenticated\//u);
      assert.match(new URL(imageUrl).pathname, /\/s--[A-Za-z0-9_-]+--\//u);
      assert.match(imageUrl, /courses-center\/payment-proofs\/test/u);
      assert.equal(imageUrl.includes("__cld_token__"), false);
    }
  } finally {
    env.NODE_ENV = originalNodeEnv;
    env.CLOUDINARY_CLOUD_NAME = originalCloudName;
    env.CLOUDINARY_API_KEY = originalApiKey;
    env.CLOUDINARY_API_SECRET = originalApiSecret;
  }
});
