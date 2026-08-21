import { Prisma, PrismaClient } from "@prisma/client";

const categoryInclude = {
  _count: { select: { courses: true } },
} satisfies Prisma.CategoryInclude;

export type CategoryWithCourseCount = Prisma.CategoryGetPayload<{
  include: typeof categoryInclude;
}>;

export class CategoriesRepository {
  constructor(private readonly database: PrismaClient) {}

  findMany(): Promise<CategoryWithCourseCount[]> {
    return this.database.category.findMany({
      include: categoryInclude,
      orderBy: { name: "asc" },
    });
  }

  findById(id: string): Promise<CategoryWithCourseCount | null> {
    return this.database.category.findUnique({ where: { id }, include: categoryInclude });
  }

  findByName(name: string) {
    return this.database.category.findUnique({ where: { name }, select: { id: true } });
  }

  create(name: string): Promise<CategoryWithCourseCount> {
    return this.database.category.create({
      data: { name },
      include: categoryInclude,
    });
  }

  update(id: string, name: string): Promise<CategoryWithCourseCount> {
    return this.database.category.update({
      where: { id },
      data: { name },
      include: categoryInclude,
    });
  }

  delete(id: string): Promise<void> {
    return this.database.category.delete({ where: { id } }).then(() => undefined);
  }
}
