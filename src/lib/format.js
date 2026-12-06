/**
 * Format numeric price in Indian Rupees (₹).
 */
export function formatPrice(price) {
  const numeric = Number(price);
  if (!Number.isFinite(numeric)) return '₹0';
  const hasDecimals = Math.round(numeric * 100) % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(numeric);
}

/**
 * Normalize phone digits for WhatsApp wa.me links.
 * Defaults 10-digit Indian mobile numbers to country code 91.
 */
export function normalizeWhatsAppDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/**
 * Returns the single permanent public catalog URL.
 */
export function getPermanentCatalogUrl(origin) {
  const baseOrigin =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  return `${baseOrigin}/catalog`;
}

/**
 * Builds a WhatsApp share URL with a ready-to-send catalog message.
 */
export function buildCatalogWhatsAppShareUrl({ businessName, catalogUrl, recipientPhone = '' }) {
  const cleanName = (businessName || 'our store').trim();
  const message = `Hello! Browse the latest products and prices from ${cleanName} here:\n${catalogUrl}`;
  const digits = normalizeWhatsAppDigits(recipientPhone);
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Builds a WhatsApp inquiry URL for a specific product on the customer catalog.
 */
export function buildProductInquiryWhatsAppUrl({
  whatsappNumber,
  businessName,
  productName,
  price,
  catalogUrl,
}) {
  const digits = normalizeWhatsAppDigits(whatsappNumber);
  if (!digits) return '';
  const message = `Hello ${businessName || ''}, I am interested in:\n*${productName}* (${formatPrice(price)})\nFrom your catalog: ${catalogUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.trim())}`;
}

/**
 * Builds a tel: href for direct phone calls.
 */
export function buildDirectCallHref(phoneNumber) {
  const cleaned = String(phoneNumber || '').replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}
