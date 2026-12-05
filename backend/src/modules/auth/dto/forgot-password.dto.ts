import { Transform } from "class-transformer";
import { IsAuthEmail } from "./email-address.decorator.js";

export class ForgotPasswordDto {
  @IsAuthEmail()
  @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() : value)
  email!: string;
}
