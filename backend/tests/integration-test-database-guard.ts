interface DatabaseTarget {
  host: string;
  port: number;
  database: string;
  schema: string;
}

export interface IntegrationTestDatabaseSettings {
  databaseUrl: string;
  directUrl: string;
}

const disposableConfirmation = "I_CONFIRM_THIS_DATABASE_IS_DISPOSABLE";
const testDatabaseNamePattern = /(?:^|[_-])test(?:$|[_-])/iu;
const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1"]);

function requiredSetting(environment: NodeJS.ProcessEnv, name: string): string {
  const value = environment[name];
  if (!value || value.trim() !== value) {
    throw new Error(`${name} must be configured without surrounding whitespace`);
  }
  return value;
}

function parseDatabaseTarget(value: string, settingName: string): DatabaseTarget {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${settingName} must be a valid PostgreSQL URL`);
  }

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error(`${settingName} must use a PostgreSQL URL scheme`);
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/gu, "");
  let database: string;
  try {
    database = decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw new Error(`${settingName} must contain a valid database name`);
  }

  const schemas = url.searchParams.getAll("schema");
  if (!host || !database || database.includes("/") || schemas.length > 1 || (schemas.length === 1 && !schemas[0])) {
    throw new Error(`${settingName} must identify exactly one database and schema`);
  }

  return {
    host: loopbackHosts.has(host) ? "loopback" : host,
    port: url.port ? Number(url.port) : 5432,
    database,
    schema: schemas[0] ?? "public",
  };
}

function sameTarget(left: DatabaseTarget, right: DatabaseTarget): boolean {
  return left.host === right.host
    && left.port === right.port
    && left.database === right.database
    && left.schema === right.schema;
}

export function validateIntegrationTestDatabase(
  environment: NodeJS.ProcessEnv,
): IntegrationTestDatabaseSettings {
  if (environment.NODE_ENV !== "test") {
    throw new Error('NODE_ENV must be exactly "test" to run integration tests');
  }

  if (environment.ALLOW_DESTRUCTIVE_TEST_DATABASE !== "true") {
    throw new Error("Set ALLOW_DESTRUCTIVE_TEST_DATABASE=true to opt in to destructive integration tests");
  }
  if (environment.TEST_DATABASE_DISPOSABLE_CONFIRMATION !== disposableConfirmation) {
    throw new Error("Explicit confirmation that the test database is disposable is required");
  }

  const databaseUrl = requiredSetting(environment, "TEST_DATABASE_URL");
  const directUrl = requiredSetting(environment, "TEST_DIRECT_URL");
  const configuredDatabaseName = requiredSetting(environment, "TEST_DATABASE_NAME");
  const applicationUrl = requiredSetting(environment, "DATABASE_URL");

  if (!testDatabaseNamePattern.test(configuredDatabaseName)) {
    throw new Error("TEST_DATABASE_NAME must clearly identify a test database");
  }

  const testTarget = parseDatabaseTarget(databaseUrl, "TEST_DATABASE_URL");
  const directTarget = parseDatabaseTarget(directUrl, "TEST_DIRECT_URL");
  const applicationTarget = parseDatabaseTarget(applicationUrl, "DATABASE_URL");

  if (testTarget.host !== "loopback" || directTarget.host !== "loopback") {
    throw new Error("Test database URLs must target a local loopback host; hosted databases are not allowed");
  }

  if (testTarget.database !== configuredDatabaseName) {
    throw new Error("TEST_DATABASE_NAME must match the database named in TEST_DATABASE_URL");
  }
  if (!sameTarget(testTarget, directTarget)) {
    throw new Error("TEST_DIRECT_URL must identify the same local test database as TEST_DATABASE_URL");
  }
  if (sameTarget(testTarget, applicationTarget)
    || testTarget.database === applicationTarget.database) {
    throw new Error("The test database must be distinct from DATABASE_URL");
  }

  return { databaseUrl, directUrl };
}
