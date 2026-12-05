import { IsAuthEmail } from "./email-address.decorator.js";
import { TransformEmailAddress } from "../../../common/validation/email-address.decorator.js";

export class ForgotPasswordDto {
  @IsAuthEmail()
  @TransformEmailAddress()
  email!: string;
}
