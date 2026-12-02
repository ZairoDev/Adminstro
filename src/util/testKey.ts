import { timingSafeEqual } from "crypto";

function readTestKey(): string {
  const value = process.env["TEST_KEY"];
  return typeof value === "string" ? value.trim() : "";
}

export function isTestKey(headerValue: string | null): boolean {
  const expectedValue = readTestKey();
  if (!headerValue || !expectedValue) return false;
  const provided = Buffer.from(headerValue.trim());
  const expected = Buffer.from(expectedValue);
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}
