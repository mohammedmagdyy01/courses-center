import { Prisma, PrismaClient, UserRole } from "@prisma/client";

const courseInclude = {
  category: true,
  trainer: { select: { id: true, name: true, email: true } },
} satisfies Prisma.CourseInclude;

export type CourseWithRelations = Prisma.CourseGetPayload<{
  include: typeof courseInclude;
}>;

export class CoursesRepository {
  constructor(private readonly database: PrismaClient) {}

  findMany(where: Prisma.CourseWhereInput): Promise<CourseWithRelations[]> {
    return this.database.course.findMany({
      where,
      include: courseInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  findById(id: string): Promise<CourseWithRelations | null> {
    return this.database.course.findUnique({ where: { id }, include: courseInclude });
  }

  findCategoryById(id: string) {
    return this.database.category.findUnique({ where: { id }, select: { id: true } });
  }

  findTrainerById(id: string) {
    return this.database.user.findFirst({
      where: { id, role: UserRole.TRAINER, isActive: true },
      select: { id: true },
    });
  }

  create(data: {
    title: string;
    description?: string | null;
    price: number;
    categoryId: string;
    trainerId: string;
    isPublished?: boolean;
  }): Promise<CourseWithRelations> {
    return this.database.course.create({
      data: {
        title: data.title,
        description: data.description,
        price: new Prisma.Decimal(data.price),
        isPublished: data.isPublished,
        category: { connect: { id: data.categoryId } },
        trainer: { connect: { id: data.trainerId } },
      },
      include: courseInclude,
    });
  }

  update(
    id: string,
    data: {
      title?: string;
      description?: string | null;
      price?: number;
      categoryId?: string;
      trainerId?: string;
      isPublished?: boolean;
    },
  ): Promise<CourseWithRelations> {
    const { categoryId, trainerId, price, ...fields } = data;

    return this.database.course.update({
      where: { id },
      data: {
        ...fields,
        ...(price !== undefined ? { price: new Prisma.Decimal(price) } : {}),
        ...(categoryId ? { category: { connect: { id: categoryId } } } : {}),
        ...(trainerId ? { trainer: { connect: { id: trainerId } } } : {}),
      },
      include: courseInclude,
    });
  }

  delete(id: string): Promise<CourseWithRelations> {
    return this.database.course.delete({ where: { id }, include: courseInclude });
  }
}
