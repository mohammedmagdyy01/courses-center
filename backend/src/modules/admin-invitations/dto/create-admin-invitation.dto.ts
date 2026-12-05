import { IsEmailAddress, TransformEmailAddress } from "../../../common/validation/email-address.decorator.js";

export class CreateAdminInvitationDto {
  @IsEmailAddress()
  @TransformEmailAddress()
  email!: string;
}
