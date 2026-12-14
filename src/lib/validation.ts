const PLACEHOLDER_NAMES = new Set([
  'guest',
  'user',
  'customer',
  'diner',
  'admin',
  'super admin',
  'kitchen admin',
  'test',
  'testing',
  'tester',
  'demo',
  'sample',
  'dummy',
  'fake',
  'unknown',
  'anonymous',
  'anon',
  'na',
  'n/a',
  'none',
  'nil',
  'null',
  'asdf',
  'qwerty',
  'abc',
  'abcd',
  'xyz',
  'name',
  'your name',
  'full name',
  'walk in',
  'walk-in',
  'temp',
  'check',
]);

const DUMMY_MOBILE_NUMBERS = new Set([
  '9876543210',
  '9876543211',
  '9123456789',
  '9988776655',
  '9898989898',
  '9000000000',
  '8000000000',
  '7000000000',
  '6000000000',
]);

export function normalizeMobileNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function validateRealMobileNumber(raw: string): {
  valid: boolean;
  digits: string;
  error?: string;
} {
  const digits = normalizeMobileNumber(raw);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      digits,
      error: 'Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.',
    };
  }
  if (/^(\d)\1{9}$/.test(digits) || DUMMY_MOBILE_NUMBERS.has(digits)) {
    return {
      valid: false,
      digits,
      error: 'Please enter your real 10-digit mobile number (not a sample or repeated number).',
    };
  }
  return { valid: true, digits };
}

export function validateRealFullName(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2 || cleaned.length > 80) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter your real full name (2 to 80 characters).',
    };
  }
  if (!/^[\p{L}][\p{L}\s.'-]{1,79}$/u.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Enter a real name using letters only (no numbers or symbols).',
    };
  }
  const lettersOnly = cleaned.replace(/[^\p{L}]/gu, '');
  if (lettersOnly.length < 2 || /^([\p{L}])\1+$/iu.test(lettersOnly)) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter your real full name.',
    };
  }
  const lower = cleaned.toLowerCase();
  const words = lower.split(/[\s.'-]+/).filter(Boolean);
  const STRONG_PLACEHOLDER_WORDS = new Set([
    'guest',
    'test',
    'testing',
    'tester',
    'demo',
    'dummy',
    'fake',
    'sample',
    'asdf',
    'qwerty',
    'anonymous',
    'anon',
    'null',
  ]);
  if (
    PLACEHOLDER_NAMES.has(lower) ||
    (words.length > 0 && words.every((w) => PLACEHOLDER_NAMES.has(w))) ||
    words.some((w) => STRONG_PLACEHOLDER_WORDS.has(w))
  ) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter your real full name instead of a placeholder.',
    };
  }
  return { valid: true, cleaned };
}
