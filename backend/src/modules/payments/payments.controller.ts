import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { UserRole } from "@prisma/client";
import type { Express } from "express";
import { PaginationQueryDto } from "../../common/dto/pagination-query.dto.js";
import { ConfirmTrainerPayoutDto } from "./dto/confirm-trainer-payout.dto.js";
import { CreatePaymentDto } from "./dto/create-payment.dto.js";
import { DisputeTrainerPayoutDto } from "./dto/dispute-trainer-payout.dto.js";
import { PaymentAccountDto } from "./dto/payment-account.dto.js";
import { PaymentMethodsQueryDto, TrainerBalanceQueryDto } from "./dto/payment-query.dto.js";
import { PlatformCommissionDto } from "./dto/platform-commission.dto.js";
import { PlatformPaymentAccountDto, UpdatePlatformPaymentAccountDto } from "./dto/platform-payment-account.dto.js";
import { RefundPaymentDto } from "./dto/refund-payment.dto.js";
import { ResolveTrainerPayoutDisputeDto } from "./dto/resolve-trainer-payout-dispute.dto.js";
import { ReviewPaymentDto } from "./dto/review-payment.dto.js";
import { TrainerPayoutDto } from "./dto/trainer-payout.dto.js";
import { PaymentsService } from "./payments.service.js";
import { getPagination } from "../../utils/pagination.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";

@Controller("api/payments")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
export class PaymentsController {
  constructor(@Inject(PaymentsService) private readonly service: PaymentsService) {}

  @Get()
  async list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    const result = await this.service.list(actor, query.page, query.pageSize, query.search);
    return {
      payments: result.payments,
      pagination: getPagination(query.page, query.pageSize, result.total),
    };
  }

  @Get("methods")
  async methods(@CurrentUser() actor: AuthenticatedUser, @Query() query: PaymentMethodsQueryDto) {
    return { methods: await this.service.getPaymentMethods(query.enrollmentId, actor) };
  }

  @Get("platform/accounts")
  @Roles(UserRole.ADMIN)
  async platformAccounts() {
    return { accounts: await this.service.listPlatformPaymentAccounts() };
  }

  @Post("platform/accounts")
  @Roles(UserRole.ADMIN)
  async createPlatformAccount(
    @Body() input: PlatformPaymentAccountDto,
  ) {
    return { account: await this.service.createPlatformPaymentAccount(input) };
  }

  @Patch("platform/accounts/:id")
  @Roles(UserRole.ADMIN)
  async updatePlatformAccount(
    @Param("id") id: string,
    @Body() input: UpdatePlatformPaymentAccountDto,
  ) {
    return { account: await this.service.updatePlatformPaymentAccount(id, input) };
  }

  @Delete("platform/accounts/:id")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deletePlatformAccount(@Param("id") id: string): Promise<void> {
    await this.service.deletePlatformPaymentAccount(id);
  }

  @Get("platform/commission")
  @Roles(UserRole.ADMIN)
  async getCommission() {
    return this.service.getPlatformCommission();
  }

  @Put("platform/commission")
  @Roles(UserRole.ADMIN)
  async setCommission(
    @Body() input: PlatformCommissionDto,
  ) {
    const settings = await this.service.setPlatformCommission(input);
    return { commissionPercent: settings.commissionPercent };
  }

  @Get("trainer/balance")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async trainerBalance(@CurrentUser() actor: AuthenticatedUser, @Query() query: TrainerBalanceQueryDto) {
    if (actor.role === UserRole.ADMIN && query.trainerId !== undefined && query.trainerId.trim().length === 0) {
      throw new BadRequestException("trainerId must not be empty");
    }

    const trainerId = actor.role === UserRole.ADMIN && query.trainerId !== undefined
      ? query.trainerId
      : actor.sub;
    return this.service.getTrainerBalance(trainerId);
  }

  @Get("trainer/payouts")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async payouts(@CurrentUser() actor: AuthenticatedUser) {
    return { payouts: await this.service.listTrainerPayouts(actor) };
  }

  @Post("trainer/payouts")
  @Roles(UserRole.ADMIN)
  async createPayout(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: TrainerPayoutDto,
  ) {
    return { payout: await this.service.createTrainerPayout(input, actor.sub) };
  }

  @Patch("trainer/payouts/:id/confirm")
  @Roles(UserRole.TRAINER)
  async confirmPayout(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: ConfirmTrainerPayoutDto,
  ) {
    return { payout: await this.service.confirmTrainerPayout(id, actor, input) };
  }

  @Patch("trainer/payouts/:id/dispute")
  @Roles(UserRole.TRAINER)
  async disputePayout(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: DisputeTrainerPayoutDto,
  ) {
    return { payout: await this.service.disputeTrainerPayout(id, actor, input) };
  }

  @Patch("trainer/payouts/:id/resolve")
  @Roles(UserRole.ADMIN)
  async resolvePayoutDispute(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: ResolveTrainerPayoutDisputeDto,
  ) {
    return { payout: await this.service.resolveTrainerPayoutDispute(id, actor, input) };
  }

  @Get("trainer/:trainerId/accounts")
  @Roles(UserRole.ADMIN)
  async trainerAccountsForAdmin(@Param("trainerId") trainerId: string) {
    return { accounts: await this.service.getTrainerAccountsForAdmin(trainerId) };
  }

  @Get("trainer/accounts")
  @Roles(UserRole.TRAINER)
  async trainerAccounts(@CurrentUser() actor: AuthenticatedUser) {
    return { accounts: await this.service.getTrainerAccounts(actor.sub) };
  }

  @Post("trainer/accounts")
  @Roles(UserRole.TRAINER)
  @HttpCode(HttpStatus.OK)
  async saveTrainerAccount(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: PaymentAccountDto,
  ) {
    return { account: await this.service.saveTrainerAccount(actor.sub, input) };
  }

  @Delete("trainer/accounts/:id")
  @Roles(UserRole.TRAINER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTrainerAccount(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string): Promise<void> {
    await this.service.deleteTrainerAccount(actor.sub, id);
  }

  @Post("proof")
  @Roles(UserRole.USER)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor("proof", {
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_request, file, callback) => callback(null, file.mimetype.startsWith("image/")),
  }))
  async uploadProof(@CurrentUser() actor: AuthenticatedUser, @UploadedFile() file: Express.Multer.File | undefined) {
    if (!file) {
      throw new BadRequestException("An image file is required");
    }
    return this.service.uploadProof(actor, file);
  }

  @Get(":id")
  async getById(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) {
    return { payment: await this.service.getById(id, actor) };
  }

  @Post()
  @Roles(UserRole.USER)
  async create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: CreatePaymentDto,
  ) {
    return { payment: await this.service.create(actor, input) };
  }

  @Post(":id/refund")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async refund(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: RefundPaymentDto,
  ) {
    return this.service.refundVerifiedPayment(id, actor, input);
  }

  @Patch(":id/review")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async review(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: ReviewPaymentDto,
  ) {
    return { payment: await this.service.review(id, actor, input) };
  }
}
