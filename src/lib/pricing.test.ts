import { describe, expect, it } from "vitest";
import { MONTHLY_SUBSCRIPTION_KES } from "./pricing";

describe("member subscription price", () => {
  it("stays at KES 1,500 per month", () => {
    expect(MONTHLY_SUBSCRIPTION_KES).toBe(1500);
  });
});