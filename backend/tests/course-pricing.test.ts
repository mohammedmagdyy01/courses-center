import assert from "node:assert/strict";
import { Prisma, UserRole } from "@prisma/client";
import { test } from "node:test";
import { CoursesRepository } from "../src/modules/courses/courses.repository.js";
import { CoursesService } from "../src/modules/courses/courses.service.js";
import { AppError } from "../src/utils/app-error.js";

test("course creation calculates discounted prices with decimal half-up rounding", async () => {
  const scenarios = [
    { originalPrice: 0.25, discountPercent: 2, expectedPrice: "0.25" },
    { originalPrice: 10, discountPercent: 5, expectedPrice: "9.50" },
    { originalPrice: 99.99, discountPercent: 10, expectedPrice: "89.99" },
    { originalPrice: 100, discountPercent: 50, expectedPrice: "50.00" },
    { originalPrice: 19.99, discountPercent: 15, expectedPrice: "16.99" },
    { originalPrice: 1, discountPercent: 0, expectedPrice: "1.00" },
  ];

  for (const scenario of scenarios) {
    let persisted: Parameters<CoursesRepository["create"]>[0] | undefined;
    const repository = {
      findCategoryById: async () => ({ id: "category-1" }),
      findTrainerById: async () => ({ id: "trainer-1" }),
      create: async (data: Parameters<CoursesRepository["create"]>[0]) => {
        persisted = data;
        return data;
      },
    };
    const service = new CoursesService(repository as unknown as CoursesRepository);

    await service.create(
      { sub: "trainer-1", role: UserRole.TRAINER },
      {
        title: "Course",
        price: scenario.originalPrice,
        discountPercent: scenario.discountPercent,
        categoryId: "category-1",
      },
    );

    assert.ok(persisted);
    assert.ok(persisted.price instanceof Prisma.Decimal);
    assert.equal(persisted.price.toFixed(2), scenario.expectedPrice);
    if (scenario.discountPercent === 0) {
      assert.equal(persisted.originalPrice, null);
    } else {
      assert.ok(persisted.originalPrice instanceof Prisma.Decimal);
      assert.equal(persisted.originalPrice.toFixed(2), scenario.originalPrice.toFixed(2));
    }
  }
});

test("course updates recalculate from persisted Decimal original prices", async () => {
  let persisted: Parameters<CoursesRepository["update"]>[1] | undefined;
  const repository = {
    findById: async () => ({
      id: "course-1",
      trainerId: "trainer-1",
      originalPrice: new Prisma.Decimal("0.25"),
      price: new Prisma.Decimal("0.24"),
      discountPercent: 2,
      isPublished: false,
    }),
    update: async (_id: string, data: Parameters<CoursesRepository["update"]>[1]) => {
      persisted = data;
      return data;
    },
  };
  const service = new CoursesService(repository as unknown as CoursesRepository);

  await service.update(
    "course-1",
    { sub: "trainer-1", role: UserRole.TRAINER },
    { discountPercent: 2 },
  );

  assert.ok(persisted);
  assert.ok(persisted.originalPrice instanceof Prisma.Decimal);
  assert.ok(persisted.price instanceof Prisma.Decimal);
  assert.equal(persisted.originalPrice.toFixed(2), "0.25");
  assert.equal(persisted.price.toFixed(2), "0.25");
});

test("course creation still rejects discounts above 50 percent", async () => {
  let persisted = false;
  const repository = {
    findCategoryById: async () => ({ id: "category-1" }),
    findTrainerById: async () => ({ id: "trainer-1" }),
    create: async () => {
      persisted = true;
      return {};
    },
  };
  const service = new CoursesService(repository as unknown as CoursesRepository);

  await assert.rejects(
    () => service.create(
      { sub: "trainer-1", role: UserRole.TRAINER },
      {
        title: "Course",
        price: 100,
        discountPercent: 51,
        categoryId: "category-1",
      },
    ),
    (error: unknown) => error instanceof AppError && error.statusCode === 400,
  );
  assert.equal(persisted, false);
});
