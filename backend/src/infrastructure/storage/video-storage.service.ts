import { v2 as cloudinary } from "cloudinary";
import { Readable } from "node:stream";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";
import type { UploadedFile } from "../../utils/uploaded-file.js";

export class VideoStorageService {
  private readonly signedUrlLifetimeSeconds = 24 * 60 * 60;
  private readonly trainerDemoMaxBytes = 100 * 1024 * 1024;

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

  async uploadTrainerApplicationDemo(file: UploadedFile, publicId: string) {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError(503, "Video storage is not configured");
    }
    if (file.buffer.length === 0 || file.buffer.length > this.trainerDemoMaxBytes) {
      throw new AppError(400, "The teaching demo must be between 1 byte and 100 MB");
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });

    return new Promise<{
      publicId: string;
      bytes: number;
      format: string;
      durationSeconds: number | null;
    }>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          resource_type: "video",
          type: "authenticated",
          public_id: publicId,
          overwrite: false,
          invalidate: true,
        },
        (error, result) => {
          const validFormat = result?.format && ["mp4", "mov", "webm"].includes(result.format.toLowerCase());
          if (
            error ||
            !result?.public_id ||
            result.public_id !== publicId ||
            result.resource_type !== "video" ||
            result.type !== "authenticated" ||
            !validFormat ||
            !Number.isInteger(result.bytes) ||
            result.bytes < 1 ||
            result.bytes > this.trainerDemoMaxBytes
          ) {
            reject(new AppError(502, "Cloudinary could not verify the teaching demo upload"));
            return;
          }
          resolve({
            publicId: result.public_id,
            bytes: result.bytes,
            format: result.format,
            durationSeconds: typeof result.duration === "number" && Number.isFinite(result.duration)
              ? result.duration
              : null,
          });
        },
      );

      Readable.from(file.buffer).pipe(upload);
    });
  }

  async deleteTrainerApplicationDemo(publicId: string): Promise<void> {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError(503, "Video storage is not configured");
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });

    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "video",
      type: "authenticated",
      invalidate: true,
    });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new AppError(502, "Cloudinary could not delete the replaced teaching demo");
    }
  }

  getSignedUrl(
    publicId: string,
    resourceType: "image" | "video",
    lifetimeSeconds = this.signedUrlLifetimeSeconds,
  ) {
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
      auth_token: {
        key: env.CLOUDINARY_API_SECRET!,
        duration: lifetimeSeconds,
      },
    });
  }
}
