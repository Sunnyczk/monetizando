import { describe, expect, it } from "vitest";
import {
  formatPixCountdown,
  isValidCnpj,
  isValidCpf,
  isValidCpfCnpj,
  onlyDigits,
} from "@/lib/pix";

describe("pix helpers", () => {
  it("normalizes digits", () => {
    expect(onlyDigits("529.982.247-25")).toBe("52998224725");
  });

  it("validates CPF values", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
  });

  it("validates CNPJ values", () => {
    expect(isValidCnpj("04.252.011/0001-10")).toBe(true);
    expect(isValidCnpj("11.111.111/1111-11")).toBe(false);
  });

  it("validates CPF or CNPJ transparently", () => {
    expect(isValidCpfCnpj("52998224725")).toBe(true);
    expect(isValidCpfCnpj("04252011000110")).toBe(true);
    expect(isValidCpfCnpj("123")).toBe(false);
  });

  it("formats countdown and handles expiration", () => {
    const now = new Date("2026-03-01T12:00:00.000Z").getTime();
    const expiry = new Date("2026-03-01T12:01:05.000Z");

    expect(formatPixCountdown(expiry, now)).toBe("1:05");
    expect(formatPixCountdown(expiry, expiry.getTime())).toBe("expirado");
  });
});
