import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { PaymentsService } from "./payments.service.js";
import {
  createPaymentSchema,
  confirmTrainerPayoutSchema,
  disputeTrainerPayoutSchema,
  paymentAccountSchema,
  platformCommissionSchema,
  platformPaymentAccountSchema,
  reviewPaymentSchema,
  refundPaymentSchema,
  resolveTrainerPayoutDisputeSchema,
  trainerPayoutSchema,
  updatePlatformPaymentAccountSchema,
} from "./payments.schemas.js";
import { getPagination, paginationQuerySchema } from "../../utils/pagination.js";

export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  methods = async (_request: Request, response: Response) => {
    const actor = (_request as AuthenticatedRequest).user;
    const enrollmentId = typeof _request.query.enrollmentId === "string" ? _request.query.enrollmentId : undefined;
    response.json({ methods: await this.service.getPaymentMethods(enrollmentId, actor) });
  };

  trainerAccounts = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    response.json({ accounts: await this.service.getTrainerAccounts(actor.sub) });
  };

  saveTrainerAccount = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = paymentAccountSchema.parse(request.body);
    response.json({ account: await this.service.saveTrainerAccount(actor.sub, input) });
  };

  deleteTrainerAccount = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    await this.service.deleteTrainerAccount(actor.sub, String(request.params.id));
    response.sendStatus(204);
  };

  trainerAccountsForAdmin = async (request: Request, response: Response) => {
    response.json({ accounts: await this.service.getTrainerAccountsForAdmin(String(request.params.trainerId)) });
  };

  platformAccounts = async (_request: Request, response: Response) => {
    response.json({ accounts: await this.service.listPlatformPaymentAccounts() });
  };

  createPlatformAccount = async (request: Request, response: Response) => {
    const input = platformPaymentAccountSchema.parse(request.body);
    response.status(201).json({ account: await this.service.createPlatformPaymentAccount(input) });
  };

  updatePlatformAccount = async (request: Request, response: Response) => {
    const input = updatePlatformPaymentAccountSchema.parse(request.body);
    response.json({ account: await this.service.updatePlatformPaymentAccount(String(request.params.id), input) });
  };

  deletePlatformAccount = async (request: Request, response: Response) => {
    await this.service.deletePlatformPaymentAccount(String(request.params.id));
    response.sendStatus(204);
  };

  getCommission = async (_request: Request, response: Response) => {
    response.json(await this.service.getPlatformCommission());
  };

  setCommission = async (request: Request, response: Response) => {
    const input = platformCommissionSchema.parse(request.body);
    const settings = await this.service.setPlatformCommission(input);
    response.json({ commissionPercent: settings.commissionPercent });
  };

  trainerBalance = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const trainerId = actor.role === "ADMIN" && typeof request.query.trainerId === "string"
      ? request.query.trainerId
      : actor.sub;
    response.json(await this.service.getTrainerBalance(trainerId));
  };

  payouts = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    response.json({ payouts: await this.service.listTrainerPayouts(actor) });
  };

  createPayout = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = trainerPayoutSchema.parse(request.body);
    const payout = await this.service.createTrainerPayout(input, actor.sub);
    response.status(201).json({ payout });
  };

  confirmPayout = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = confirmTrainerPayoutSchema.parse(request.body);
    const payout = await this.service.confirmTrainerPayout(String(request.params.id), actor, input);
    response.json({ payout });
  };

  disputePayout = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = disputeTrainerPayoutSchema.parse(request.body);
    const payout = await this.service.disputeTrainerPayout(String(request.params.id), actor, input);
    response.json({ payout });
  };

  resolvePayoutDispute = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = resolveTrainerPayoutDisputeSchema.parse(request.body);
    const payout = await this.service.resolveTrainerPayoutDispute(String(request.params.id), actor, input);
    response.json({ payout });
  };

  uploadProof = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    if (!request.file) {
      response.status(400).json({ message: "An image file is required" });
      return;
    }
    const proof = await this.service.uploadProof(actor, request.file);
    response.json(proof);
  };

  list = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const query = paginationQuerySchema.parse(request.query);
    const result = await this.service.list(actor, query.page, query.pageSize, query.search);
    response.json({ payments: result.payments, pagination: getPagination(query.page, query.pageSize, result.total) });
  };

  getById = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const payment = await this.service.getById(String(request.params.id), actor);
    response.json({ payment });
  };

  create = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = createPaymentSchema.parse(request.body);
    const payment = await this.service.create(actor, input);
    response.status(201).json({ payment });
  };

  review = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = reviewPaymentSchema.parse(request.body);
    const payment = await this.service.review(String(request.params.id), actor, input);
    response.json({ payment });
  };

  refund = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = refundPaymentSchema.parse(request.body);
    const result = await this.service.refundVerifiedPayment(String(request.params.id), actor, input);
    response.json(result);
  };
}
