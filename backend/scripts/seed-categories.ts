import { prisma } from "../src/lib/prisma.js";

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

console.log(`Ready: ${defaultCategories.length} default categories`);
await prisma.$disconnect();
