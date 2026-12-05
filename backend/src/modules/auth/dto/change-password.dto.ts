import { IsString, Matches, MaxLength, MinLength, Validate, ValidationArguments, ValidatorConstraint, ValidatorConstraintInterface } from "class-validator";
import { STRONG_PASSWORD_PATTERN } from "../password.js";

@ValidatorConstraint({ name: "differentFromCurrentPassword", async: false })
class DifferentFromCurrentPasswordConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, arguments_: ValidationArguments): boolean {
    const input = arguments_.object as ChangePasswordDto;
    return typeof value === "string" && value !== input.currentPassword;
  }

  defaultMessage(): string {
    return "New password must be different from current password";
  }
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: "Too small: expected string to have >=1 characters" })
  currentPassword!: string;

  @IsString()
  @MinLength(8, { message: "Too small: expected string to have >=8 characters" })
  @MaxLength(72, { message: "Too big: expected string to have <=72 characters" })
  @Matches(STRONG_PASSWORD_PATTERN, {
    message: "Password must contain lowercase, uppercase, number, and special character",
  })
  @Validate(DifferentFromCurrentPasswordConstraint)
  newPassword!: string;
}
