import { ValidateBy } from "class-validator";
import { registerSchema } from "../../../../modules/auth/auth.schemas.js";

const emailSchema = registerSchema.shape.email;

export function IsAuthEmail(): PropertyDecorator {
  return ValidateBy({
    name: "isEmail",
    validator: {
      validate: (value: unknown) => emailSchema.safeParse(value).success,
      defaultMessage: () => "Invalid email address",
    },
  });
}
