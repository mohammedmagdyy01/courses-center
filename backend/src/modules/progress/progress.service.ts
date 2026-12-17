import { UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { ProgressRepository, LessonWithCourse } from "./progress.repository.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { VideoStorageService } from "../../infrastructure/storage/video-storage.service.js";
import type { UploadedFile } from "../../utils/uploaded-file.js";
import type { CreateLessonDto } from "./dto/create-lesson.dto.js";
import type { UpdateLessonDto } from "./dto/update-lesson.dto.js";
import type { UpdateProgressDto } from "./dto/update-progress.dto.js";

export type ProgressActor = { sub: string; role: UserRole };

export class ProgressService {
  constructor(
    private readonly repository: ProgressRepository,
    _notifications: NotificationsService,
    private readonly videoStorage: VideoStorageService,
  ) {}

  async listLessons(courseId: string, actor: ProgressActor) {
    const course = await this.ensureCourseExists(courseId);

    if (actor.role === UserRole.TRAINER && course.trainerId !== actor.sub) {
      throw new AppError(404, "Course not found");
    }

    if (actor.role === UserRole.USER) {
      const enrollment = await this.repository.findActiveEnrollmentForCourse(actor.sub, courseId);
      if (!enrollment) {
        throw new AppError(403, "An active enrollment is required");
      }
    }

    const lessons = await this.repository.findLessons(courseId, actor.role === UserRole.USER);
    return lessons.map((lesson) => this.withSignedVideoUrl(lesson));
  }

  async createLesson(actor: ProgressActor, input: CreateLessonDto) {
    const course = await this.ensureCourseExists(input.courseId);
    this.ensureCourseManager(actor, course.trainerId);
    return this.repository.createLesson(input);
  }

  async updateLesson(id: string, actor: ProgressActor, input: UpdateLessonDto) {
    const lesson = await this.ensureLessonExists(id);
    this.ensureCourseManager(actor, lesson.course.trainerId);
    return this.repository.updateLesson(id, input);
  }

  async deleteLesson(id: string, actor: ProgressActor) {
    const lesson = await this.ensureLessonExists(id);
    this.ensureCourseManager(actor, lesson.course.trainerId);
    await this.repository.deleteLesson(id);
  }

  async uploadLessonVideo(
    id: string,
    actor: ProgressActor,
    file: UploadedFile,
  ) {
    const lesson = await this.ensureLessonExists(id);
    this.ensureCourseManager(actor, lesson.course.trainerId);

    if (!file.mimetype.startsWith("video/")) {
      throw new AppError(400, "Only video files are supported");
    }

    const uploadedVideo = await this.videoStorage.uploadLessonVideo(file, lesson.title);
    return this.repository.updateLesson(id, {
      contentUrl: uploadedVideo.contentUrl,
      videoPublicId: uploadedVideo.videoId,
    });
  }

  async listMyProgress(actor: ProgressActor) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users have learning progress");
    }

    const progress = await this.repository.findUserProgress(actor.sub);
    return progress.map((enrollment) => {
      const publishedLessons = enrollment.course.lessons.flatMap((lesson) => {
        const { isPublished, ...visibleLesson } = lesson;
        return isPublished ? [visibleLesson] : [];
      });
      const publishedProgress = enrollment.progress.flatMap((item) => {
        const { isPublished, ...visibleLesson } = item.lesson;
        return isPublished ? [{ ...item, lesson: visibleLesson }] : [];
      });

      if (enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED") {
        return {
          ...enrollment,
          course: {
            ...enrollment.course,
            lessons: publishedLessons.map((lesson) => this.withSignedVideoUrl(lesson)),
          },
          progress: publishedProgress.map((item) => ({
            ...item,
            lesson: this.withSignedVideoUrl(item.lesson),
          })),
        };
      }

      return {
        ...enrollment,
        course: {
          ...enrollment.course,
          lessons: publishedLessons.map((lesson) => this.withSignedVideoUrl({
            ...lesson,
            contentUrl: null,
            videoPublicId: null,
          })),
        },
        progress: publishedProgress.map((item) => ({
          ...item,
          lesson: this.withSignedVideoUrl({
            ...item.lesson,
            contentUrl: null,
            videoPublicId: null,
          }),
        })),
      };
    });
  }

  async updateLessonProgress(
    lessonId: string,
    actor: ProgressActor,
    input: UpdateProgressDto,
  ) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users can update learning progress");
    }

    const enrollment = await this.repository.findEnrollmentForLesson(actor.sub, lessonId);
    if (!enrollment) {
      throw new AppError(403, "An active enrollment is required");
    }

    const result = await this.repository.setProgress(enrollment.id, lessonId, input.completed, input.watchedSeconds);
    const progressPercentage = result.lessonCount
      ? Math.round((result.completedCount / result.lessonCount) * 100)
      : 0;

    void result.newlyCompleted;

    return {
      progress: result.progress,
      lessonCount: result.lessonCount,
      completedCount: result.completedCount,
      wasAlreadyCompleted: result.wasAlreadyCompleted,
      progressPercentage,
    };
  }

  private withSignedVideoUrl<T extends { contentUrl: string | null; videoPublicId?: string | null }>(
    lesson: T,
  ): Omit<T, "videoPublicId"> {
    const { videoPublicId, ...visibleLesson } = lesson;
    return {
      ...visibleLesson,
      contentUrl: videoPublicId
        ? this.videoStorage.getSignedUrl(videoPublicId, "video")
        : visibleLesson.contentUrl,
    };
  }

  private async ensureCourseExists(id: string) {
    const course = await this.repository.findCourse(id);
    if (!course) {
      throw new AppError(404, "Course not found");
    }
    return course;
  }

  private async ensureLessonExists(id: string): Promise<LessonWithCourse> {
    const lesson = await this.repository.findLessonById(id);
    if (!lesson) {
      throw new AppError(404, "Lesson not found");
    }
    return lesson;
  }

  private ensureCourseManager(actor: ProgressActor, trainerId: string) {
    if (actor.role !== UserRole.ADMIN && (actor.role !== UserRole.TRAINER || actor.sub !== trainerId)) {
      throw new AppError(403, "You do not have permission to manage this course");
    }
  }
}
