import { v2 as cloudinary } from "cloudinary";
import { Readable } from "node:stream";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";
import type { UploadedFile } from "../../utils/uploaded-file.js";

export class VideoStorageService {
  async uploadLessonVideo(file: UploadedFile, title: string) {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError(503, "Video storage is not configured");
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });

    return new Promise<{ videoId: string; contentUrl: string }>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          resource_type: "video",
          type: "authenticated",
          folder: "courses-center/lessons",
          context: { lesson_title: title },
        },
        (error, result) => {
          if (error || !result?.public_id || !result.secure_url) {
            reject(new AppError(502, "Cloudinary could not upload the video"));
            return;
          }
          resolve({ videoId: result.public_id, contentUrl: this.getSignedUrl(result.public_id, "video") });
        },
      );

      Readable.from(file.buffer).pipe(upload);
    });
  }

  async uploadPaymentProof(file: UploadedFile) {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError(503, "Image storage is not configured");
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });

    return new Promise<{ proofId: string; proofUrl: string }>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        { resource_type: "image", type: "authenticated", folder: "courses-center/payment-proofs" },
        (error, result) => {
          if (error || !result?.public_id) {
            reject(new AppError(502, "Cloudinary could not upload the payment proof"));
            return;
          }
          resolve({ proofId: result.public_id, proofUrl: this.getSignedUrl(result.public_id, "image") });
        },
      );

      Readable.from(file.buffer).pipe(upload);
    });
  }

  getSignedUrl(publicId: string, resourceType: "image" | "video") {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError(503, "Cloudinary storage is not configured");
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });

    return cloudinary.url(publicId, {
      secure: true,
      sign_url: true,
      type: "authenticated",
      resource_type: resourceType,
    });
  }
}
