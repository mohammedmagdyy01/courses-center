import assert from "node:assert/strict";
import { UserRole } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import { CoursesRepository } from "../src/modules/courses/courses.repository.js";
import { CoursesService } from "../src/modules/courses/courses.service.js";
import { AppError } from "../src/utils/app-error.js";

const trainerA = { sub: "trainer-a", role: UserRole.TRAINER };
const admin = { sub: "admin-1", role: UserRole.ADMIN };
const user = { sub: "user-1", role: UserRole.USER };

function course(trainerId: string, isPublished = false, id = `${trainerId}-course`) {
  return {
    id,
    title: `${trainerId} course`,
    description: null,
    trainerId,
    isPublished,
    categoryId: "category-1",
    originalPrice: null,
    price: 20,
    discountPercent: 0,
  };
}

function createService(repositoryOverrides: Record<string, unknown> = {}) {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const repository = {
    findMany: async (
      where: { trainerId?: string; isPublished?: boolean },
      page: number,
      pageSize: number,
      search: string,
    ) => {
      const args: unknown[] = [where, page, pageSize, search];
      calls.push({ method: "findMany", args });
      const matching = [
        course("trainer-a"),
        course("trainer-b"),
        course("trainer-b", true, "trainer-b-published-course"),
      ].filter((item) =>
        (where.trainerId === undefined || item.trainerId === where.trainerId) &&
        (where.isPublished === undefined || item.isPublished === where.isPublished) &&
        (!search || item.title.includes(search)),
      );
      return {
        courses: matching.slice((page - 1) * pageSize, page * pageSize),
        total: matching.length,
      };
    },
    findById: async (id: string) => {
      calls.push({ method: "findById", args: [id] });
      return id === "trainer-a-course" ? course("trainer-a") : course("trainer-b");
    },
    create: async (...args: unknown[]) => {
      calls.push({ method: "create", args });
      return course(
        (args[0] as { trainerId: string }).trainerId,
        (args[0] as { isPublished?: boolean }).isPublished,
      );
    },
    findCategoryById: async () => ({ id: "category-1" }),
    findTrainerById: async () => ({ id: "trainer-a" }),
    update: async (...args: unknown[]) => {
      calls.push({ method: "update", args });
      return course("trainer-a", (args[1] as { isPublished?: boolean }).isPublished);
    },
    delete: async (...args: unknown[]) => {
      calls.push({ method: "delete", args });
      return course("trainer-a");
    },
    ...repositoryOverrides,
  };

  return {
    service: new CoursesService(repository as unknown as CoursesRepository),
    calls,
  };
}

test("course list scopes trainers to their own courses and preserves other role filters", async () => {
  const { service, calls } = createService();

  const trainerResults = await service.list(trainerA, 1, 10, "course");
  const adminResults = await service.list(admin, 1, 20, "");
  const userResults = await service.list(user, 1, 5, "course");

  assert.deepEqual(trainerResults.courses.map(({ id }) => id), ["trainer-a-course"]);
  assert.equal(trainerResults.total, 1);
  assert.deepEqual(adminResults.courses.map(({ id }) => id), [
    "trainer-a-course",
    "trainer-b-course",
    "trainer-b-published-course",
  ]);
  assert.equal(adminResults.total, 3);
  assert.deepEqual(userResults.courses.map(({ isPublished }) => isPublished), [true]);
  assert.equal(userResults.total, 1);
  assert.deepEqual(calls.map(({ args }) => args), [
    [{ trainerId: "trainer-a" }, 1, 10, "course"],
    [{}, 1, 20, ""],
    [{ isPublished: true }, 1, 5, "course"],
  ]);
});

test("repository applies trainer ownership to page results and total counts with search and pagination", async () => {
  const queries: Array<{ method: string; args: { where: unknown; skip?: number; take?: number } }> = [];
  const database = {
    course: {
      findMany: async (args: { where: unknown; skip: number; take: number }) => {
        queries.push({ method: "findMany", args });
        return [];
      },
      count: async (args: { where: unknown }) => {
        queries.push({ method: "count", args });
        return 0;
      },
    },
  };
  const repository = new CoursesRepository(database as unknown as PrismaClient);

  await repository.findMany({ trainerId: trainerA.sub }, 2, 10, "typescript");

  assert.deepEqual(queries.map(({ args }) => args.where), [
    {
      AND: [
        { trainerId: trainerA.sub },
        {
          OR: [
            { title: { contains: "typescript", mode: "insensitive" } },
            { description: { contains: "typescript", mode: "insensitive" } },
          ],
        },
      ],
    },
    {
      AND: [
        { trainerId: trainerA.sub },
        {
          OR: [
            { title: { contains: "typescript", mode: "insensitive" } },
            { description: { contains: "typescript", mode: "insensitive" } },
          ],
        },
      ],
    },
  ]);
  assert.deepEqual([queries[0].args.skip, queries[0].args.take], [10, 10]);
});

test("course detail authorization preserves owner, Admin, and published User access", async () => {
  const { service } = createService({
    findById: async (id: string) => {
      if (id === "trainer-b-published-course") {
        return course("trainer-b", true, id);
      }
      if (id === "trainer-b-course") {
        return course("trainer-b");
      }
      return course("trainer-a");
    },
  });

  assert.deepEqual(await service.getById("trainer-a-course", trainerA), course("trainer-a"));
  assert.deepEqual(await service.getById("trainer-b-course", admin), course("trainer-b"));
  assert.deepEqual(
    await service.getById("trainer-b-published-course", user),
    course("trainer-b", true, "trainer-b-published-course"),
  );

  await assert.rejects(
    () => service.getById("trainer-b-course", trainerA),
    (error: unknown) => error instanceof AppError && error.statusCode === 404,
  );
  await assert.rejects(
    () => service.getById("trainer-b-course", user),
    (error: unknown) => error instanceof AppError && error.statusCode === 404,
  );
});

test("trainer course updates and deletes enforce ownership and preserve owner operations", async () => {
  const { service, calls } = createService();

  assert.deepEqual(
    await service.update("trainer-a-course", trainerA, { title: "Updated course" }),
    course("trainer-a"),
  );
  await service.delete("trainer-a-course", trainerA);

  for (const operation of [
    () => service.update("trainer-b-course", trainerA, { title: "Unauthorized update" }),
    () => service.delete("trainer-b-course", trainerA),
  ]) {
    await assert.rejects(
      operation,
      (error: unknown) => error instanceof AppError && error.statusCode === 403,
    );
  }

  assert.deepEqual(
    calls.filter(({ method }) => method === "update" || method === "delete").map(({ method }) => method),
    ["update", "delete"],
  );
});

test("Admin can update and delete courses owned by any Trainer", async () => {
  const { service, calls } = createService();

  await service.update("trainer-b-course", admin, { title: "Admin update" });
  await service.delete("trainer-b-course", admin);

  assert.deepEqual(
    calls.filter(({ method }) => method === "update" || method === "delete")
      .map(({ method, args }) => [method, args[0]]),
    [["update", "trainer-b-course"], ["delete", "trainer-b-course"]],
  );
});

test("Trainer cannot set course publication state during create or update", async () => {
  const { service, calls } = createService();
  const createInput = {
    title: "Trainer course",
    price: 20,
    discountPercent: 0,
    categoryId: "category-1",
    isPublished: true,
  };

  for (const isPublished of [true, false]) {
    await assert.rejects(
      () => service.create(trainerA, { ...createInput, isPublished }),
      (error: unknown) => error instanceof AppError &&
        error.statusCode === 403 &&
        error.message === "Only admins can change course publication status",
    );
    await assert.rejects(
      () => service.update("trainer-a-course", trainerA, { isPublished }),
      (error: unknown) => error instanceof AppError &&
        error.statusCode === 403 &&
        error.message === "Only admins can change course publication status",
    );
  }

  assert.equal(calls.some(({ method }) => method === "create" || method === "update"), false);
});

test("Admin can publish and unpublish courses", async () => {
  const { service, calls } = createService();
  const createInput = {
    title: "Admin course",
    price: 20,
    discountPercent: 0,
    categoryId: "category-1",
    trainerId: "trainer-a",
  };

  const created = await service.create(admin, { ...createInput, isPublished: true });
  const unpublished = await service.update("trainer-b-course", admin, { isPublished: false });

  assert.equal(created.isPublished, true);
  assert.equal(unpublished.isPublished, false);
  assert.deepEqual(
    calls.filter(({ method }) => method === "create" || method === "update")
      .map(({ method, args }) => [method, method === "create" ? (args[0] as { isPublished?: boolean }).isPublished : (args[1] as { isPublished?: boolean }).isPublished]),
    [["create", true], ["update", false]],
  );
});
