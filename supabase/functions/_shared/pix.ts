import { HttpError } from "./http.ts";

const MIN_PIX_AMOUNT = 100;
const MAX_PIX_AMOUNT = 1_000_000;

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function allDigitsEqual(value: string) {
  return /^(\d)\1+$/.test(value);
}

function validateCpf(value: string) {
  if (value.length !== 11 || allDigitsEqual(value)) {
    return false;
  }

  let sum = 0;
  for (let index = 0; index < 9; index += 1) {
    sum += Number(value[index]) * (10 - index);
  }

  let remainder = (sum * 10) % 11;
  if (remainder === 10) {
    remainder = 0;
  }

  if (remainder !== Number(value[9])) {
    return false;
  }

  sum = 0;
  for (let index = 0; index < 10; index += 1) {
    sum += Number(value[index]) * (11 - index);
  }

  remainder = (sum * 10) % 11;
  if (remainder === 10) {
    remainder = 0;
  }

  return remainder === Number(value[10]);
}

function validateCnpj(value: string) {
  if (value.length !== 14 || allDigitsEqual(value)) {
    return false;
  }

  const firstWeights = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const secondWeights = [6, ...firstWeights];

  let sum = 0;
  for (let index = 0; index < firstWeights.length; index += 1) {
    sum += Number(value[index]) * firstWeights[index];
  }

  let remainder = sum % 11;
  const firstDigit = remainder < 2 ? 0 : 11 - remainder;

  if (firstDigit !== Number(value[12])) {
    return false;
  }

  sum = 0;
  for (let index = 0; index < secondWeights.length; index += 1) {
    sum += Number(value[index]) * secondWeights[index];
  }

  remainder = sum % 11;
  const secondDigit = remainder < 2 ? 0 : 11 - remainder;

  return secondDigit === Number(value[13]);
}

export function normalizeCpfCnpj(value: string | undefined) {
  if (!value || typeof value !== "string") {
    return null;
  }

  const normalized = onlyDigits(value);

  if (normalized.length === 11 && validateCpf(normalized)) {
    return normalized;
  }

  if (normalized.length === 14 && validateCnpj(normalized)) {
    return normalized;
  }

  return null;
}

export function normalizePixAmount(value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function validatePixAmount(value: number | undefined) {
  const normalized = normalizePixAmount(value);

  if (normalized === null) {
    return null;
  }

  if (normalized < MIN_PIX_AMOUNT || normalized > MAX_PIX_AMOUNT) {
    return null;
  }

  return normalized;
}

export function sameMoneyAmount(left: number, right: number) {
  return Math.round(left * 100) === Math.round(right * 100);
}

export async function readJsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch (error) {
    console.error("[pix] Invalid JSON body:", error);
    throw new HttpError(400, "Corpo JSON invalido");
  }
}
