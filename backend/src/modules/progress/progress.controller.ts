import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { ProgressService } from "./progress.service.js";
import {
  createLessonSchema,
  updateLessonSchema,
  updateProgressSchema,
} from "./progress.schemas.js";

export class ProgressController {
  constructor(private readonly service: ProgressService) {}

  listLessons = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const lessons = await this.service.listLessons(String(request.params.courseId), actor);
    response.json({ lessons });
  };

  createLesson = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = createLessonSchema.parse(request.body);
    const lesson = await this.service.createLesson(actor, input);
    response.status(201).json({ lesson });
  };

  updateLesson = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = updateLessonSchema.parse(request.body);
    const lesson = await this.service.updateLesson(String(request.params.id), actor, input);
    response.json({ lesson });
  };

  deleteLesson = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    await this.service.deleteLesson(String(request.params.id), actor);
    response.sendStatus(204);
  };

  uploadLessonVideo = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    if (!request.file) {
      response.status(400).json({ message: "A video file is required" });
      return;
    }

    const lesson = await this.service.uploadLessonVideo(
      String(request.params.id),
      actor,
      request.file,
    );
    response.json({ lesson });
  };

  listMyProgress = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const progress = await this.service.listMyProgress(actor);
    response.json({ progress });
  };

  updateLessonProgress = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = updateProgressSchema.parse(request.body);
    const progress = await this.service.updateLessonProgress(
      String(request.params.lessonId),
      actor,
      input,
    );
    response.json({ progress });
  };
}
