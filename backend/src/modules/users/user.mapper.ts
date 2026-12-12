import { User } from "@prisma/client";

export type PublicUser = Omit<User, "passwordHash" | "accessTokenVersion">;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash, accessTokenVersion, ...publicUser } = user;
  void passwordHash;
  void accessTokenVersion;
  return publicUser;
}
