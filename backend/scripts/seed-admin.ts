import { UserRole } from "@prisma/client";
import { z } from "zod";
import { env } from "../src/config/env.js";
import { prisma } from "../src/infrastructure/prisma/prisma.client.js";
import { hashPassword, strongPasswordSchema } from "../src/modules/auth/password.js";

const adminSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).max(100),
  ADMIN_EMAIL: z.string().trim().email().toLowerCase(),
  ADMIN_PASSWORD: strongPasswordSchema,
});

const adminInput = adminSchema.parse(process.env);

const existingAdmin = await prisma.user.findUnique({ where: { email: adminInput.ADMIN_EMAIL } });

if (existingAdmin) {
  if (existingAdmin.role !== UserRole.ADMIN) {
    throw new Error("The configured admin email belongs to a non-admin user");
  }

  console.log("Admin already exists");
} else {
  await prisma.user.create({
    data: {
      name: adminInput.ADMIN_NAME,
      email: adminInput.ADMIN_EMAIL,
      passwordHash: await hashPassword(adminInput.ADMIN_PASSWORD),
      role: UserRole.ADMIN,
    },
  });
  console.log("Admin created");
}

const defaultCategories = [
  "Web Development",
  "Programming",
  "Design",
  "Business",
  "Marketing",
];

for (const name of defaultCategories) {
  await prisma.category.upsert({
    where: { name },
    update: {},
    create: { name },
  });
}

console.log("Default categories are ready");

await prisma.$disconnect();
void env;
