import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  SUPPORTED_INDIAN_LANGUAGES,
  USER_ROLES,
  getRoleWorkspaceConfig,
  isSupportedIndianLanguage,
  isValidRole,
  normalizePhone,
  validateAuthInput,
  validateOnboardingInput,
} from "../src/auth.js";

const frontendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

test("supports all 22 Eighth Schedule Indian language codes", () => {
  assert.equal(SUPPORTED_INDIAN_LANGUAGES.length, 22);
  for (const lang of SUPPORTED_INDIAN_LANGUAGES) {
    assert.equal(isSupportedIndianLanguage(lang.code), true);
  }
  for (const invalid of ["en", "fr", "", null, undefined]) {
    assert.equal(isSupportedIndianLanguage(invalid), false);
  }
});

test("defines worker, factory, and business roles only", () => {
  assert.deepEqual(
    USER_ROLES.map((r) => r.id),
    ["worker", "factory", "business"],
  );
  assert.equal(isValidRole("worker"), true);
  assert.equal(isValidRole("factory"), true);
  assert.equal(isValidRole("business"), true);
  assert.equal(isValidRole("admin"), false);
});

test("validateAuthInput accepts valid email and mobile signups/logins", () => {
  assert.equal(normalizePhone("9876543210"), "+919876543210");

  const emailSignup = validateAuthInput({
    mode: "signup",
    identifier: "Suresh@Example.COM",
    password: "StrongPass#2026",
    fullName: "Suresh Rao",
    preferredLanguage: "te",
  });
  assert.equal(emailSignup.ok, true);
  assert.equal(emailSignup.payload.email, "suresh@example.com");
  assert.equal(emailSignup.payload.preferred_language, "te");

  const phoneLogin = validateAuthInput({
    mode: "login",
    identifier: "9876543210",
    password: "StrongPass#2026",
  });
  assert.equal(phoneLogin.ok, true);
  assert.equal(phoneLogin.payload.identifier, "+919876543210");
});

test("validateAuthInput rejects invalid credentials and unsupported languages", () => {
  assert.equal(
    validateAuthInput({
      mode: "login",
      identifier: "bad-email",
      password: "StrongPass#2026",
    }).ok,
    false,
  );
  assert.equal(
    validateAuthInput({
      mode: "login",
      identifier: "user@example.com",
      password: "short",
    }).ok,
    false,
  );
  assert.equal(
    validateAuthInput({
      mode: "signup",
      identifier: "user@example.com",
      password: "StrongPass#2026",
      fullName: "",
      preferredLanguage: "hi",
    }).ok,
    false,
  );
  assert.equal(
    validateAuthInput({
      mode: "signup",
      identifier: "user@example.com",
      password: "StrongPass#2026",
      fullName: "Valid Name",
      preferredLanguage: "en",
    }).ok,
    false,
  );
});

test("validateOnboardingInput enforces role and organization rules", () => {
  const workerOk = validateOnboardingInput({
    role: "worker",
    fullName: "Suresh",
    preferredLanguage: "hi",
    city: "Hyderabad",
  });
  assert.equal(workerOk.ok, true);

  const factoryMissingOrg = validateOnboardingInput({
    role: "factory",
    fullName: "Anita",
    preferredLanguage: "mr",
    organizationName: "",
  });
  assert.equal(factoryMissingOrg.ok, false);

  const businessOk = validateOnboardingInput({
    role: "business",
    fullName: "Kiran",
    preferredLanguage: "kn",
    organizationName: "Sagittal Infra",
  });
  assert.equal(businessOk.ok, true);

  const badRole = validateOnboardingInput({
    role: "superuser",
    fullName: "Attacker",
    preferredLanguage: "hi",
  });
  assert.equal(badRole.ok, false);
});

test("AuthFlow.jsx and App.jsx wire AuthPage and OnboardingPage", () => {
  const authFlow = fs.readFileSync(
    path.join(frontendRoot, "src/AuthFlow.jsx"),
    "utf8",
  );
  const app = fs.readFileSync(
    path.join(frontendRoot, "src/App.jsx"),
    "utf8",
  );
  assert.match(authFlow, /export function AuthPage/);
  assert.match(authFlow, /export function OnboardingPage/);
  assert.doesNotMatch(authFlow, /Continue as Demo User/);
  assert.match(app, /OnboardingPage/);
  assert.match(app, /!user\.onboarding_completed/);
  assert.doesNotMatch(app, /Try instant demo|Demo User/);
});

test("getRoleWorkspaceConfig differentiates worker, factory, and business views", () => {
  const worker = getRoleWorkspaceConfig("worker");
  const factory = getRoleWorkspaceConfig("factory");
  const business = getRoleWorkspaceConfig("business");

  assert.notEqual(worker.heroTitle, factory.heroTitle);
  assert.notEqual(factory.heroTitle, business.heroTitle);
  assert.notEqual(worker.navJobsLabel, factory.navJobsLabel);
  assert.notEqual(factory.navJobsLabel, business.navJobsLabel);
  assert.equal(worker.workspaceLabel, "Trade Readiness");
  assert.equal(factory.workspaceLabel, "Plant Facility");
  assert.equal(business.workspaceLabel, "Business Entity");
  assert.match(
    fs.readFileSync(path.join(frontendRoot, "src/App.jsx"), "utf8"),
    /EmployerHiringSection/,
  );
});
