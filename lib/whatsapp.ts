/**
 * Normalizes a phone/WhatsApp number to E.164 format (+<country><digits>).
 * - Strips spaces, dashes, and parentheses.
 * - Converts 11-digit Nigerian local mobile numbers (070, 080, 081, 090, 091) to +234...
 * - Converts 13-digit 234... numbers to +234...
 * - Preserves valid international + numbers with 10-15 digits total.
 * Returns null if invalid.
 */
export function normalizeWhatsAppNumber(raw: string): string | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }

  const cleaned = raw.trim().replace(/[\s\-()]/g, "");
  if (!cleaned) {
    return null;
  }

  // 11-digit Nigerian local mobile number: 070/080/081/090/091 + 8 digits
  if (/^0(?:70|80|81|90|91)\d{8}$/.test(cleaned)) {
    return `+234${cleaned.slice(1)}`;
  }

  // 13-digit Nigerian international format without '+': 234 + 10 digits
  if (/^234\d{10}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  // International '+' format with 10 to 15 total digits
  if (/^\+[1-9]\d{9,14}$/.test(cleaned)) {
    return cleaned;
  }

  return null;
}

/**
 * Builds a https://wa.me/<digits> chat URL from a raw or E.164 WhatsApp number.
 */
export function buildWhatsAppChatUrl(
  number?: string | null,
  message?: string
): string | null {
  if (!number) return null;
  const normalized = normalizeWhatsAppNumber(number);
  if (!normalized) return null;

  const digits = normalized.replace(/^\+/, "");
  const baseUrl = `https://wa.me/${digits}`;
  if (message && message.trim()) {
    return `${baseUrl}?text=${encodeURIComponent(message.trim())}`;
  }
  return baseUrl;
}

