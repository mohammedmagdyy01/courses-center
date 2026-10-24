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

  findMany(where: Prisma.CourseWhereInput, page: number, pageSize: number, search: string) {
    const searchWhere = search ? { OR: [{ title: { contains: search, mode: "insensitive" as const } }, { description: { contains: search, mode: "insensitive" as const } }] } : {};
    return Promise.all([
      this.database.course.findMany({
        where: { AND: [where, searchWhere] },
        include: courseInclude,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.database.course.count({ where: { AND: [where, searchWhere] } }),
    ]).then(([courses, total]) => ({ courses, total }));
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
    originalPrice?: number | null;
    price: number;
    discountPercent?: number;
    categoryId: string;
    trainerId: string;
    isPublished?: boolean;
  }): Promise<CourseWithRelations> {
    return this.database.course.create({
      data: {
        title: data.title,
        description: data.description,
        originalPrice: data.originalPrice === null || data.originalPrice === undefined ? undefined : new Prisma.Decimal(data.originalPrice),
        price: new Prisma.Decimal(data.price),
        discountPercent: data.discountPercent ?? 0,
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
      originalPrice?: number | null;
      discountPercent?: number;
      categoryId?: string;
      trainerId?: string;
      isPublished?: boolean;
    },
  ): Promise<CourseWithRelations> {
    const { categoryId, trainerId, price, originalPrice, discountPercent, ...fields } = data;

    return this.database.course.update({
      where: { id },
      data: {
        ...fields,
        ...(price !== undefined ? { price: new Prisma.Decimal(price) } : {}),
        ...(originalPrice !== undefined ? { originalPrice: originalPrice === null ? null : new Prisma.Decimal(originalPrice) } : {}),
        ...(discountPercent !== undefined ? { discountPercent } : {}),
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
