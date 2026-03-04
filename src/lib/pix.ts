export const MIN_PIX_DEPOSIT_AMOUNT = 100;

export const onlyDigits = (value: string) => value.replace(/\D/g, "");

const allDigitsEqual = (value: string) => /^(\d)\1+$/.test(value);

const normalizeDocumentDigits = (value: string, expectedLength: number) => {
  const digits = onlyDigits(value);

  if (digits.length !== expectedLength || allDigitsEqual(digits)) {
    return null;
  }

  return digits;
};

const calculateCpfCheckDigit = (digits: string, digitsToValidate: number) => {
  let sum = 0;

  for (let index = 0; index < digitsToValidate; index += 1) {
    sum += Number(digits[index]) * (digitsToValidate + 1 - index);
  }

  const remainder = (sum * 10) % 11;
  return remainder === 10 ? 0 : remainder;
};

const calculateModulo11CheckDigit = (
  digits: string,
  weights: readonly number[]
) => {
  let sum = 0;

  for (let index = 0; index < weights.length; index += 1) {
    sum += Number(digits[index]) * weights[index];
  }

  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
};

export const isValidCpf = (value: string) => {
  const digits = normalizeDocumentDigits(value, 11);

  if (!digits) {
    return false;
  }

  return (
    calculateCpfCheckDigit(digits, 9) === Number(digits[9]) &&
    calculateCpfCheckDigit(digits, 10) === Number(digits[10])
  );
};

export const isValidCnpj = (value: string) => {
  const digits = normalizeDocumentDigits(value, 14);

  if (!digits) {
    return false;
  }

  const firstWeights = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const secondWeights = [6, ...firstWeights];

  return (
    calculateModulo11CheckDigit(digits, firstWeights) === Number(digits[12]) &&
    calculateModulo11CheckDigit(digits, secondWeights) === Number(digits[13])
  );
};

export const isValidCpfCnpj = (value: string) => {
  const digits = onlyDigits(value);

  if (digits.length === 11) {
    return isValidCpf(digits);
  }

  if (digits.length === 14) {
    return isValidCnpj(digits);
  }

  return false;
};

export const formatPixCountdown = (expiry: Date | null, now = Date.now()) => {
  if (!expiry) {
    return "";
  }

  const diff = expiry.getTime() - now;

  if (diff <= 0) {
    return "expirado";
  }

  const minutes = Math.floor(diff / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1_000);

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};
