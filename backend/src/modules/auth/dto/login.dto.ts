import { IsString, MinLength } from "class-validator";
import { IsAuthEmail } from "./email-address.decorator.js";
import { TransformEmailAddress } from "../../../common/validation/email-address.decorator.js";

export class LoginDto {
  @IsAuthEmail()
  @TransformEmailAddress()
  email!: string;

  @IsString()
  @MinLength(1, { message: "Too small: expected string to have >=1 characters" })
  password!: string;
}
