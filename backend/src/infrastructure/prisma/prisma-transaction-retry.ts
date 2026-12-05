import { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 25;
const MAX_JITTER_MS = 25;

type RetryDependencies = {
  sleep?: (milliseconds: number) => Promise<void>;
  random?: () => number;
};

export async function retrySerializableTransaction<T>(
  runTransaction: () => Promise<T>,
  dependencies: RetryDependencies = {},
): Promise<T> {
  const sleep = dependencies.sleep ?? wait;
  const random = dependencies.random ?? Math.random;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await runTransaction();
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034") {
        throw error;
      }

      if (attempt === MAX_ATTEMPTS) {
        throw new AppError(503, "Transaction temporarily unavailable; please retry");
      }

      const jitter = Math.floor(random() * MAX_JITTER_MS);
      await sleep(BASE_DELAY_MS * (2 ** (attempt - 1)) + jitter);
    }
  }

  throw new Error("Unreachable transaction retry state");
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
