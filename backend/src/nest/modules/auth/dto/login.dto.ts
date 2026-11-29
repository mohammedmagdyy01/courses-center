import { Transform } from "class-transformer";
import { IsString, MinLength } from "class-validator";
import { IsAuthEmail } from "./email-address.decorator.js";

export class LoginDto {
  @IsAuthEmail()
  @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() : value)
  email!: string;

  @IsString()
  @MinLength(1, { message: "Too small: expected string to have >=1 characters" })
  password!: string;
}
