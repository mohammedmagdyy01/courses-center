import assert from "node:assert/strict";
import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { test } from "node:test";
import { PaginationQueryDto } from "../src/common/dto/pagination-query.dto.js";
import { IsEmailAddress, TransformEmailAddress } from "../src/common/validation/email-address.decorator.js";
import { RegisterDto } from "../src/modules/auth/dto/register.dto.js";
import { CreateCourseDto } from "../src/modules/courses/dto/create-course.dto.js";
import { UpdateCourseDto } from "../src/modules/courses/dto/update-course.dto.js";
import { CreatePaymentDto } from "../src/modules/payments/dto/create-payment.dto.js";
import { PlatformCommissionDto } from "../src/modules/payments/dto/platform-commission.dto.js";
import { PlatformPaymentAccountDto, UpdatePlatformPaymentAccountDto } from "../src/modules/payments/dto/platform-payment-account.dto.js";
import { TrainerPayoutDto } from "../src/modules/payments/dto/trainer-payout.dto.js";
import { CreateTrainerApplicationDto } from "../src/modules/trainer-applications/dto/create-trainer-application.dto.js";
import { ReviewTrainerApplicationDto } from "../src/modules/trainer-applications/dto/review-trainer-application.dto.js";
import { TrainerApplicationProfileDto } from "../src/modules/trainer-applications/dto/trainer-application-profile.dto.js";
import { UpdateEnrollmentDto } from "../src/modules/enrollments/dto/update-enrollment.dto.js";

class EmailAddressProbe {
  email!: string;
}

IsEmailAddress()(EmailAddressProbe.prototype, "email");
TransformEmailAddress()(EmailAddressProbe.prototype, "email");

function errorsFor<T extends object>(dto: new () => T, input: object) {
  return validateSync(plainToInstance(dto, input));
}

test("email validation retains Zod-compatible address rules", () => {
  const isValidEmail = (email: string) => errorsFor(EmailAddressProbe, { email }).length === 0;

  assert.equal(isValidEmail(`${String.fromCodePoint(0xFC)}@example.com`), false);
  assert.equal(isValidEmail(`${"a".repeat(65)}@example.com`), true);
  assert.equal(isValidEmail("user+tag@example.com"), true);
  assert.equal(isValidEmail("a..b@example.com"), false);
  assert.equal(isValidEmail("user@sub.example.com"), true);
  assert.equal(isValidEmail("user@example..com"), false);
  assert.equal(isValidEmail("user@bad_domain.com"), false);
  assert.equal(isValidEmail("user@example-.com"), true);
  assert.equal(isValidEmail("user@localhost"), false);
  assert.equal(isValidEmail("user@example.c"), false);

  const kelvinEmail = `${String.fromCodePoint(0x212A)}@example.com`;
  const registration = plainToInstance(RegisterDto, {
    name: "Learner",
    email: kelvinEmail,
    password: "StrongPass123!",
  });
  assert.equal(registration.email, kelvinEmail);
  assert.ok(validateSync(registration).some((error) => error.property === "email"));
});

test("class DTOs preserve course defaults, nullable fields, and price precision", () => {
  const course = plainToInstance(CreateCourseDto, {
    title: "Course",
    description: null,
    price: 12.5,
    categoryId: "category-1",
  });
  assert.equal(course.discountPercent, 0);
  assert.equal(validateSync(course).length, 0);

  const trimmedDescription = plainToInstance(CreateCourseDto, {
    title: "Course",
    description: "  Course details  ",
    price: 12.5,
    categoryId: "category-1",
  });
  assert.equal(trimmedDescription.description, "Course details");

  const invalidPrecision = errorsFor(CreateCourseDto, {
    title: "Course",
    price: 12.345,
    categoryId: "category-1",
  });
  assert.ok(invalidPrecision.some((error) => error.property === "price"));
  assert.ok(errorsFor(UpdateCourseDto, {}).some((error) => error.property === "__classValidation"));
  assert.ok(errorsFor(UpdateEnrollmentDto, { status: "PENDING_PAYMENT" }).length > 0);
  assert.ok(errorsFor(ReviewTrainerApplicationDto, { status: "PENDING" }).length > 0);
  assert.ok(errorsFor(ReviewTrainerApplicationDto, { status: "REJECTED" })
    .some((error) => error.constraints && "requiresReviewNoteWhenRejected" in error.constraints));
  assert.ok(errorsFor(ReviewTrainerApplicationDto, { status: "APPROVED", expectedRevision: 0 }).length === 0);
  assert.equal(errorsFor(ReviewTrainerApplicationDto, {
    status: "REJECTED",
    reviewNote: "Please add more teaching detail.",
    expectedRevision: 2,
  }).length, 0);
});

test("DTOs preserve normalization and explicit empty-to-null transformation", () => {
  const registration = plainToInstance(RegisterDto, {
    name: "  Learner  ",
    email: "  LEARNER@example.com ",
    password: "StrongPass123!",
  });
  assert.equal(registration.name, "Learner");
  assert.equal(registration.email, "learner@example.com");
  assert.equal(validateSync(registration).length, 0);

  const application = plainToInstance(CreateTrainerApplicationDto, {
    motivation: "I have extensive experience helping people learn new skills.",
    experience: "   ",
  });
  assert.equal(application.experience, null);
  assert.equal(validateSync(application).length, 0);
  assert.equal(errorsFor(CreateTrainerApplicationDto, {
    motivation: "I have extensive experience helping people learn new skills.",
    experience: null,
  }).length, 0);
  assert.ok(errorsFor(RegisterDto, {
    name: "Learner",
    email: "learner@example.com",
    password: "weak",
  }).some((error) => error.property === "password"));
});

test("trainer profile DTO validates nested qualification entries and HTTPS links", () => {
  const profile = plainToInstance(TrainerApplicationProfileDto, {
    professionalBio: "  Experienced software developer and instructor.  ",
    linkedinUrl: "https://linkedin.com/in/example",
    expertise: [" TypeScript ", "Backend"],
    education: [{
      institution: "  Example University ",
      degree: " BSc ",
      graduationYear: "2020",
    }],
    workExperience: [{
      company: "Example Co",
      position: "Engineer",
      startDate: "2020-01-01",
      endDate: "2022-01-01",
      isCurrent: false,
    }],
    portfolio: [{
      title: "Project",
      projectUrl: "https://example.com/project",
    }],
  });
  assert.equal(profile.professionalBio, "Experienced software developer and instructor.");
  assert.equal(profile.expertise?.[0], "TypeScript");
  assert.equal(validateSync(profile).length, 0);

  assert.ok(errorsFor(TrainerApplicationProfileDto, { education: null }).length > 0);
  assert.ok(errorsFor(TrainerApplicationProfileDto, {
    linkedinUrl: "http://linkedin.com/in/example",
  }).length > 0);
  assert.ok(errorsFor(TrainerApplicationProfileDto, {
    workExperience: [{
      company: "Example Co",
      position: "Engineer",
      startDate: "2022-01-01",
      endDate: "2020-01-01",
      isCurrent: false,
    }],
  }).length > 0);
});

test("payment DTOs preserve nullable proof, payment-proof rules, and monetary precision", () => {
  const validPayment = plainToInstance(CreatePaymentDto, {
    enrollmentId: "enrollment-1",
    platformPaymentAccountId: "account-1",
    transactionRef: " TX-123 ",
    proofToken: "server-issued-proof-token",
  });
  assert.equal(validPayment.method, "MANUAL_TRANSFER");
  assert.equal(validPayment.transactionRef, "TX-123");
  assert.equal(validateSync(validPayment).length, 0);

  const noProof = errorsFor(CreatePaymentDto, {
    enrollmentId: "enrollment-1",
    platformPaymentAccountId: "account-1",
    transactionRef: "TX-123",
  });
  assert.ok(noProof.some((error) => error.constraints && "paymentProofRequired" in error.constraints));

  assert.ok(errorsFor(PlatformCommissionDto, { commissionPercent: 12.345 }).length > 0);
  assert.equal(errorsFor(PlatformCommissionDto, { commissionPercent: 0.29 }).length, 0);
  assert.equal(errorsFor(PlatformCommissionDto, { commissionPercent: 0.30000000000000004 }).length, 0);
  assert.ok(errorsFor(PlatformCommissionDto, { commissionPercent: 1.005 }).length > 0);
  assert.equal(errorsFor(TrainerPayoutDto, {
    trainerId: "trainer-1",
    payoutAccountId: "account-1",
    amount: 0.30000000000000004,
    transferReference: "REF-123",
  }).length, 0);
  assert.ok(errorsFor(TrainerPayoutDto, {
    trainerId: "trainer-1",
    payoutAccountId: "account-1",
    amount: 1.005,
    transferReference: "REF-123",
  }).some((error) => error.property === "amount"));
  assert.ok(errorsFor(TrainerPayoutDto, {
    trainerId: "trainer-1",
    payoutAccountId: "account-1",
    amount: 12.345,
    transferReference: "REF-123",
  }).some((error) => error.property === "amount"));
});

test("payment account DTOs enforce valid fields and non-empty partial updates", () => {
  assert.equal(errorsFor(PlatformPaymentAccountDto, {
    method: "BANK_TRANSFER",
    label: " Main ",
    value: " 1234567 ",
    accountName: null,
    instructions: null,
  }).length, 0);
  assert.ok(errorsFor(UpdatePlatformPaymentAccountDto, {}).length > 0);
  assert.ok(errorsFor(UpdatePlatformPaymentAccountDto, {
    __classValidation: "spoof",
    label: "Valid",
  }).length > 0);
  assert.equal(errorsFor(UpdatePlatformPaymentAccountDto, { accountName: null }).length, 0);
});

test("pagination query DTO explicitly converts query strings and applies defaults", () => {
  const defaults = plainToInstance(PaginationQueryDto, {});
  assert.equal(defaults.page, 1);
  assert.equal(defaults.pageSize, 12);
  assert.equal(defaults.search, "");

  const query = plainToInstance(PaginationQueryDto, { page: "3", pageSize: "20", search: "  name " });
  assert.equal(query.page, 3);
  assert.equal(query.pageSize, 20);
  assert.equal(query.search, "name");
  assert.equal(validateSync(query).length, 0);
  assert.ok(validateSync(plainToInstance(PaginationQueryDto, { page: "0" })).length > 0);
});
