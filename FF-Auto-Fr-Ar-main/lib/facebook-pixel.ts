/**
 * Facebook Pixel utility — type-safe, error-protected, dedup-safe helpers.
 * Follows Meta best practices: unique event_id per fire, session-scoped dedup.
 */

// ── Type declaration ────────────────────────────────────────────
declare global {
  interface Window {
    fbq?: (
      action: 'track' | 'trackCustom' | 'init',
      event: string,
      params?: Record<string, unknown>,
      options?: { eventID?: string },
    ) => void;
  }
}

// ── Unique event ID (for Meta CAPI deduplication) ───────────────
function genEventId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// ── Session-scoped dedup store (survives re-renders, resets on tab close) ──
const _fired = new Set<string>();
const _pending: Array<{
  event: string;
  params: Record<string, unknown>;
  eventID: string;
}> = [];

/** Flush any events queued before window.fbq finished loading */
export function flushPendingPixelEvents(): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  while (_pending.length > 0) {
    const item = _pending.shift();
    if (item) {
      window.fbq('track', item.event, item.params, { eventID: item.eventID });
    }
  }
}

// ── Safe caller ─────────────────────────────────────────────────
function fire(
  event: string,
  params?: Record<string, unknown>,
  dedupKey?: string,          // if set, fires at most once per session key
  options?: { eventID?: string },
): void {
  if (typeof window === 'undefined') return;
  if (dedupKey) {
    if (_fired.has(dedupKey)) return;
    _fired.add(dedupKey);
  }
  const eventID = options?.eventID ?? genEventId(event);
  const payload = params ?? {};
  if (typeof window.fbq !== 'function') {
    _pending.push({ event, params: payload, eventID });
    return;
  }
  flushPendingPixelEvents();
  window.fbq('track', event, payload, { eventID });
}

// ── Public helpers ────────────────────────────────────────────────

/**
 * PageView — automatically fired by the Pixel init script.
 * Call manually for client-side SPA navigation if needed.
 */
export function trackPageView(): void {
  fire('PageView');
}

/**
 * ViewContent — fire once per page session when the product section is visible.
 * Pass a unique `sessionKey` to prevent duplicates on re-renders.
 */
export function trackViewContent(params?: {
  content_name?: string;
  content_type?: string;
  content_ids?: string[];
  value?: number;
  currency?: string;
}): void {
  fire(
    'ViewContent',
    {
      content_name: 'Free Fire Diamonds',
      content_type: 'product',
      content_ids: ['free_fire_diamonds'],
      currency: 'USD',
      ...params,
    },
    'ViewContent:home',   // dedup key — fires once per session
  );
}

/**
 * InitiateCheckout — fire when the user clicks Buy / Continue to Payment.
 * Deduplicated per checkout attempt using orderId.
 */
export function trackInitiateCheckout(params: {
  value: number;
  currency?: string;
  num_items?: number;
  content_name?: string;
  orderId?: string;
}): void {
  const { orderId, ...rest } = params;
  fire(
    'InitiateCheckout',
    {
      currency: 'USD',
      content_name: 'Free Fire Diamonds',
      content_ids: ['free_fire_diamonds'],
      num_items: 1,
      ...rest,
    },
    orderId ? `InitiateCheckout:${orderId}` : undefined,
  );
}

/**
 * Purchase — fire once on the Success page after confirmed payment.
 * Deduplicated by orderId to prevent double-counting.
 */
export function trackPurchase(params: {
  value: number;
  currency?: string;
  content_name?: string;
  content_ids?: string[];
  orderId?: string;
}): void {
  const { orderId, ...rest } = params;
  fire(
    'Purchase',
    {
      currency: 'USD',
      content_name: 'Free Fire Diamonds',
      content_ids: ['free_fire_diamonds'],
      ...rest,
    },
    orderId ? `Purchase:${orderId}` : 'Purchase:once',
    { eventID: orderId ? `purchase_${orderId}` : undefined },
  );
}
