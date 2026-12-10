/**
 * Normalizes phone numbers into E.164 format, defaulting 10-digit Indian
 * mobile numbers to +91 for Plivo/Exotel SIP trunking compatibility.
 */
export function normalizePhoneE164(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  // If user entered a 10-digit Indian mobile number (e.g. 9876543210)
  if (!hasPlus && digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }

  // If user entered 09876543210 (leading trunk 0)
  if (!hasPlus && digits.length === 11 && digits.startsWith("0") && /^0[6-9]\d{9}$/.test(digits)) {
    return `+91${digits.slice(1)}`;
  }

  // If user entered 919876543210 without '+'
  if (!hasPlus && digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`;
  }

  // Otherwise preserve E.164 '+' prefix
  return `+${digits}`;
}

export function isValidE164Phone(phone: string): boolean {
  const normalized = normalizePhoneE164(phone);
  // Strict E.164: + followed by 8 to 15 digits; Indian numbers are +91 followed by 10 digits
  if (normalized.startsWith("+91")) {
    return /^\+91[6-9]\d{9}$/.test(normalized);
  }
  return /^\+[1-9]\d{7,14}$/.test(normalized);
}
