/**
 * Unified Ad Pixels utility — Meta (Facebook), Google Ads (gtag.js), and TikTok (ttq).
 * Type-safe, error-protected, dedup-safe helpers mirroring Meta event lifecycle.
 */

// ── Type declarations ───────────────────────────────────────────
declare global {
  interface Window {
    fbq?: (
      action: 'track' | 'trackCustom' | 'init',
      event: string,
      params?: Record<string, unknown>,
      options?: { eventID?: string },
    ) => void;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    ttq?: {
      load?: (pixelId: string) => void;
      page?: () => void;
      track?: (
        event: string,
        params?: Record<string, unknown>,
        options?: { event_id?: string },
      ) => void;
    };
    __ffGoogleAdsConfig?: { id: string; label: string };
    __ffConfiguredGtagIds?: string[];
    __ffLoadedGtmId?: string;
  }
}

export function setActiveGoogleAdsConfig(id: string, label: string): void {
  if (typeof window === 'undefined') return;
  window.__ffGoogleAdsConfig = { id: id.trim(), label: label.trim() };
}

// ── Unique event ID (for CAPI / Events API deduplication) ───────
function genEventId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// ── Session-scoped dedup store & pending queues ─────────────────
const _fired = new Set<string>();
const _firedAdEvents = new Set<string>();

const _pending: Array<{
  event: string;
  params: Record<string, unknown>;
  eventID: string;
}> = [];

const _pendingGtag: Array<unknown[]> = [];
const _pendingTikTok: Array<{
  event: string;
  params: Record<string, unknown>;
  eventID: string;
}> = [];

/** Flush any Meta events queued before window.fbq finished loading */
export function flushPendingPixelEvents(): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  while (_pending.length > 0) {
    const item = _pending.shift();
    if (item) {
      window.fbq('track', item.event, item.params, { eventID: item.eventID });
    }
  }
}

/** Flush any Google Ads events queued before window.gtag finished loading */
export function flushPendingGoogleAdsEvents(): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  while (_pendingGtag.length > 0) {
    const args = _pendingGtag.shift();
    if (args) {
      try {
        window.gtag(...args);
      } catch {
        /* ignore */
      }
    }
  }
}

/** Flush any TikTok events queued before window.ttq finished loading */
export function flushPendingTikTokEvents(): void {
  if (typeof window === 'undefined' || typeof window.ttq?.track !== 'function') return;
  while (_pendingTikTok.length > 0) {
    const item = _pendingTikTok.shift();
    if (item) {
      try {
        if (item.event === 'PageView') {
          window.ttq.page?.();
        } else {
          window.ttq.track(item.event, item.params, { event_id: item.eventID });
        }
      } catch {
        /* ignore */
      }
    }
  }
}

function pushGtmDataLayerEvent(args: unknown[]): void {
  if (typeof window === 'undefined' || !window.__ffLoadedGtmId) return;
  if (args[0] !== 'event' || typeof args[1] !== 'string') return;
  const params =
    args[2] && typeof args[2] === 'object' ? (args[2] as Record<string, unknown>) : {};
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: args[1],
    ...params,
  });
}

function sendGtag(args: unknown[]): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag !== 'function') {
    if (window.__ffLoadedGtmId) {
      pushGtmDataLayerEvent(args);
      return;
    }
    _pendingGtag.push(args);
    return;
  }
  flushPendingGoogleAdsEvents();
  try {
    window.gtag(...args);
  } catch {
    /* ignore */
  }
}

function sendTikTok(event: string, params: Record<string, unknown>, eventID: string): void {
  if (typeof window === 'undefined') return;
  if (typeof window.ttq?.track !== 'function') {
    _pendingTikTok.push({ event, params, eventID });
    return;
  }
  flushPendingTikTokEvents();
  try {
    if (event === 'PageView') {
      window.ttq.page?.();
    } else {
      window.ttq.track(event, params, { event_id: eventID });
    }
  } catch {
    /* ignore */
  }
}

// ── Safe Meta caller ────────────────────────────────────────────
function fire(
  event: string,
  params?: Record<string, unknown>,
  dedupKey?: string,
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

function shouldFireAd(key?: string): boolean {
  if (!key) return true;
  if (_firedAdEvents.has(key)) return false;
  _firedAdEvents.add(key);
  return true;
}

// ── Public helpers ──────────────────────────────────────────────

/**
 * Individual platform PageView helpers so each pixel component tracks
 * SPA navigations independently without coupling to Meta's fbq state.
 */
export function trackMetaPageView(): void {
  fire('PageView');
}

export function trackGoogleAdsPageView(pagePath?: string): void {
  if (typeof window === 'undefined') return;
  sendGtag(['event', 'page_view', { page_path: pagePath ?? window.location.pathname }]);
}

export function trackTikTokPageView(): void {
  if (typeof window === 'undefined') return;
  sendTikTok('PageView', {}, genEventId('tt_pv'));
}

/**
 * PageView — fires across all active pixels (Meta, Google Ads, TikTok).
 */
export function trackPageView(): void {
  trackMetaPageView();
  trackGoogleAdsPageView();
  trackTikTokPageView();
}

/**
 * ViewContent — fire once per page session when the product catalog is viewed.
 */
export function trackViewContent(params?: {
  content_name?: string;
  content_type?: string;
  content_ids?: string[];
  value?: number;
  currency?: string;
}): void {
  const payload = {
    content_name: 'Free Fire Diamonds',
    content_type: 'product',
    content_ids: ['free_fire_diamonds'],
    currency: 'USD',
    ...params,
  };
  fire('ViewContent', payload, 'ViewContent:home');

  if (shouldFireAd('ViewContent:home')) {
    sendGtag([
      'event',
      'view_item',
      {
        currency: payload.currency,
        value: payload.value ?? 0,
        items: [
          {
            item_id: payload.content_ids[0] ?? 'free_fire_diamonds',
            item_name: payload.content_name,
          },
        ],
      },
    ]);
    sendTikTok(
      'ViewContent',
      {
        content_id: payload.content_ids[0] ?? 'free_fire_diamonds',
        content_type: 'product',
        content_name: payload.content_name,
        currency: payload.currency,
        value: payload.value ?? 0,
      },
      genEventId('tt_vc'),
    );
  }
}

/**
 * InitiateCheckout — fire when the user clicks Buy / Continue to Payment.
 */
export function trackInitiateCheckout(params: {
  value: number;
  currency?: string;
  num_items?: number;
  content_name?: string;
  orderId?: string;
}): void {
  const { orderId, ...rest } = params;
  const payload = {
    currency: 'USD',
    content_name: 'Free Fire Diamonds',
    content_ids: ['free_fire_diamonds'],
    num_items: 1,
    ...rest,
  };
  const dedupKey = orderId ? `InitiateCheckout:${orderId}` : undefined;
  fire('InitiateCheckout', payload, dedupKey);

  if (shouldFireAd(dedupKey)) {
    sendGtag([
      'event',
      'begin_checkout',
      {
        currency: payload.currency,
        value: payload.value,
        items: [
          {
            item_id: 'free_fire_diamonds',
            item_name: payload.content_name,
            quantity: payload.num_items,
            price: payload.value,
          },
        ],
      },
    ]);
    sendTikTok(
      'InitiateCheckout',
      {
        content_id: 'free_fire_diamonds',
        content_type: 'product',
        content_name: payload.content_name,
        quantity: payload.num_items,
        currency: payload.currency,
        value: payload.value,
      },
      orderId ? `tt_ic_${orderId}` : genEventId('tt_ic'),
    );
  }
}

/**
 * Purchase — fire once on the Success page after confirmed payment.
 */
export function trackPurchase(params: {
  value: number;
  currency?: string;
  content_name?: string;
  content_ids?: string[];
  orderId?: string;
}): void {
  const { orderId, ...rest } = params;
  const payload = {
    currency: 'USD',
    content_name: 'Free Fire Diamonds',
    content_ids: ['free_fire_diamonds'],
    ...rest,
  };
  const dedupKey = orderId ? `Purchase:${orderId}` : 'Purchase:once';
  const eventID = orderId ? `purchase_${orderId}` : undefined;
  fire('Purchase', payload, dedupKey, { eventID });

  if (shouldFireAd(dedupKey)) {
    const gAds = typeof window !== 'undefined' ? window.__ffGoogleAdsConfig : undefined;
    sendGtag([
      'event',
      'purchase',
      {
        transaction_id: orderId || eventID || genEventId('tx'),
        value: payload.value,
        currency: payload.currency,
        items: [
          {
            item_id: payload.content_ids[0] ?? 'free_fire_diamonds',
            item_name: payload.content_name,
            quantity: 1,
            price: payload.value,
          },
        ],
      },
    ]);
    if (gAds?.id && gAds?.label) {
      sendGtag([
        'event',
        'conversion',
        {
          send_to: `${gAds.id}/${gAds.label}`,
          value: payload.value,
          currency: payload.currency,
          transaction_id: orderId || eventID || genEventId('tx'),
        },
      ]);
    }
    sendTikTok(
      'CompletePayment',
      {
        content_id: payload.content_ids[0] ?? 'free_fire_diamonds',
        content_type: 'product',
        content_name: payload.content_name,
        quantity: 1,
        currency: payload.currency,
        value: payload.value,
      },
      eventID ?? genEventId('tt_purchase'),
    );
  }
}
