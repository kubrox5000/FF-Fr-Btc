'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  flushPendingGoogleAdsEvents,
  flushPendingTikTokEvents,
  setActiveGoogleAdsConfig,
  trackGoogleAdsPageView,
  trackTikTokPageView,
} from '@/lib/facebook-pixel';
import { getClientSettings } from '@/lib/settings-client';

const GADS_ID_KEY = 'ff_gads_id';
const GADS_LABEL_KEY = 'ff_gads_label';
const GTAG_ID_KEY = 'ff_google_tag_id';
const TIKTOK_ID_KEY = 'ff_tiktok_pixel_id';

const GADS_ID_RE = /^AW-\d{6,15}$/;
const GADS_LABEL_RE = /^[A-Za-z0-9_-]{4,40}$/;
const GTAG_ID_RE = /^(?:G|GT|GTM)-[A-Z0-9]{4,16}$/;
const TIKTOK_ID_RE = /^[A-Za-z0-9]{10,32}$/;

function validGadsId(v: string | null | undefined): string {
  const clean = v?.trim().toUpperCase() || '';
  return GADS_ID_RE.test(clean) ? clean : '';
}

function validGadsLabel(v: string | null | undefined): string {
  const clean = v?.trim() || '';
  return GADS_LABEL_RE.test(clean) ? clean : '';
}

function validGoogleTagId(v: string | null | undefined): string {
  const clean = v?.trim().toUpperCase() || '';
  return GTAG_ID_RE.test(clean) ? clean : '';
}

function validTikTokId(v: string | null | undefined): string {
  const clean = v?.trim().toUpperCase() || '';
  return TIKTOK_ID_RE.test(clean) ? clean : '';
}

function isGtmId(id: string): boolean {
  return id.startsWith('GTM-');
}

function isGtagMeasurementId(id: string): boolean {
  return id.startsWith('G-') || id.startsWith('GT-');
}

function ensureGtagConfigured(id: string): void {
  if (typeof window === 'undefined' || !id || typeof window.gtag !== 'function') return;
  const list = (window.__ffConfiguredGtagIds = window.__ffConfiguredGtagIds || []);
  if (list.includes(id)) return;
  list.push(id);
  try {
    window.gtag('config', id);
  } catch {
    /* ignore */
  }
}

interface AdPixelsProps {
  initialGoogleAdsId?: string;
  initialGoogleAdsLabel?: string;
  initialGoogleTagId?: string;
  initialTikTokPixelId?: string;
}

export default function AdPixels({
  initialGoogleAdsId = '',
  initialGoogleAdsLabel = '',
  initialGoogleTagId = '',
  initialTikTokPixelId = '',
}: AdPixelsProps) {
  const [gadsId, setGadsId] = useState(() => validGadsId(initialGoogleAdsId));
  const [gadsLabel, setGadsLabel] = useState(() => validGadsLabel(initialGoogleAdsLabel));
  const [googleTagId, setGoogleTagId] = useState(() => validGoogleTagId(initialGoogleTagId));
  const [tiktokId, setTiktokId] = useState(() => validTikTokId(initialTikTokPixelId));
  const pathname = usePathname();
  const initialPathRef = useRef(true);

  useEffect(() => {
    const initG = validGadsId(initialGoogleAdsId);
    const initL = validGadsLabel(initialGoogleAdsLabel);
    const initTag = validGoogleTagId(initialGoogleTagId);
    const initT = validTikTokId(initialTikTokPixelId);

    if (initG) {
      setGadsId(initG);
      setGadsLabel(initL);
      try {
        localStorage.setItem(GADS_ID_KEY, initG);
        if (initL) localStorage.setItem(GADS_LABEL_KEY, initL);
        else localStorage.removeItem(GADS_LABEL_KEY);
      } catch { /* ignore */ }
    } else {
      try {
        const cachedG = validGadsId(localStorage.getItem(GADS_ID_KEY));
        const cachedL = validGadsLabel(localStorage.getItem(GADS_LABEL_KEY));
        if (cachedG) {
          setGadsId(cachedG);
          setGadsLabel(cachedL);
        }
      } catch { /* ignore */ }
    }

    if (initTag) {
      setGoogleTagId(initTag);
      try { localStorage.setItem(GTAG_ID_KEY, initTag); } catch { /* ignore */ }
    } else {
      try {
        const cachedTag = validGoogleTagId(localStorage.getItem(GTAG_ID_KEY));
        if (cachedTag) setGoogleTagId(cachedTag);
      } catch { /* ignore */ }
    }

    if (initT) {
      setTiktokId(initT);
      try { localStorage.setItem(TIKTOK_ID_KEY, initT); } catch { /* ignore */ }
    } else {
      try {
        const cachedT = validTikTokId(localStorage.getItem(TIKTOK_ID_KEY));
        if (cachedT) setTiktokId(cachedT);
      } catch { /* ignore */ }
    }

    let cancelled = false;
    const sync = () => {
      if (cancelled) return;
      getClientSettings()
        .then((d) => {
          if (cancelled || !d) return;
          const nextG = validGadsId(d.googleAdsId);
          const nextL = validGadsLabel(d.googleAdsConversionLabel);
          const nextTag = validGoogleTagId(d.googleTagId);
          const nextT = validTikTokId(d.tiktokPixelId);

          setGadsId(nextG);
          setGadsLabel(nextL);
          setGoogleTagId(nextTag);
          setTiktokId(nextT);

          try {
            if (nextG) localStorage.setItem(GADS_ID_KEY, nextG);
            else localStorage.removeItem(GADS_ID_KEY);
            if (nextL) localStorage.setItem(GADS_LABEL_KEY, nextL);
            else localStorage.removeItem(GADS_LABEL_KEY);
            if (nextTag) localStorage.setItem(GTAG_ID_KEY, nextTag);
            else localStorage.removeItem(GTAG_ID_KEY);
            if (nextT) localStorage.setItem(TIKTOK_ID_KEY, nextT);
            else localStorage.removeItem(TIKTOK_ID_KEY);
          } catch { /* ignore */ }
        })
        .catch(() => { /* keep existing */ });
    };

    const timer = window.setTimeout(sync, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [initialGoogleAdsId, initialGoogleAdsLabel, initialGoogleTagId, initialTikTokPixelId]);

  const gtmId = isGtmId(googleTagId) ? googleTagId : '';
  const gaOrGtId = isGtagMeasurementId(googleTagId) ? googleTagId : '';
  const primaryGtagId = gadsId || gaOrGtId;
  const gtagIds = [gadsId, gaOrGtId].filter(Boolean);

  useEffect(() => {
    setActiveGoogleAdsConfig(gadsId, gadsLabel);
  }, [gadsId, gadsLabel]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.__ffLoadedGtmId = gtmId || undefined;
  }, [gtmId]);

  // Configure any newly added gtag IDs & flush queued events once gtag is available
  useEffect(() => {
    if (!primaryGtagId) return;
    const syncGtag = () => {
      if (typeof window === 'undefined' || typeof window.gtag !== 'function') return false;
      gtagIds.forEach(ensureGtagConfigured);
      flushPendingGoogleAdsEvents();
      return true;
    };
    if (syncGtag()) return;
    const poll = window.setInterval(() => {
      if (syncGtag()) window.clearInterval(poll);
    }, 150);
    const stop = window.setTimeout(() => window.clearInterval(poll), 5000);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryGtagId, gadsId, gaOrGtId]);

  // Flush queued TikTok events once ttq is available
  useEffect(() => {
    if (!tiktokId) return;
    if (typeof window !== 'undefined' && typeof window.ttq?.track === 'function') {
      flushPendingTikTokEvents();
      return;
    }
    const poll = window.setInterval(() => {
      if (typeof window.ttq?.track === 'function') {
        flushPendingTikTokEvents();
        window.clearInterval(poll);
      }
    }, 150);
    const stop = window.setTimeout(() => window.clearInterval(poll), 5000);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(stop);
    };
  }, [tiktokId]);

  // Track SPA route-change PageView independently for Google Tag/Ads, GTM, and TikTok
  useEffect(() => {
    if (!primaryGtagId && !gtmId && !tiktokId) return;
    if (initialPathRef.current) {
      initialPathRef.current = false;
      return;
    }
    if (primaryGtagId || gtmId) {
      trackGoogleAdsPageView(pathname);
    }
    if (tiktokId) {
      trackTikTokPageView();
    }
  }, [pathname, primaryGtagId, gtmId, tiktokId]);

  if (!primaryGtagId && !gtmId && !tiktokId) return null;

  const initConfigLines = gtagIds
    .map(id => `
      if (!window.__ffConfiguredGtagIds.includes('${id}')) {
        window.__ffConfiguredGtagIds.push('${id}');
        gtag('config', '${id}');
      }
    `)
    .join('\n');

  return (
    <>
      {primaryGtagId && (
        <>
          <Script
            id="google-tag-src"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryGtagId)}`}
          />
          <Script
            id="google-tag-init"
            strategy="afterInteractive"
            onReady={() => {
              gtagIds.forEach(ensureGtagConfigured);
              flushPendingGoogleAdsEvents();
            }}
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                window.__ffConfiguredGtagIds = window.__ffConfiguredGtagIds || [];
                function gtag(){dataLayer.push(arguments);}
                window.gtag = window.gtag || gtag;
                gtag('js', new Date());
                ${initConfigLines}
              `,
            }}
          />
        </>
      )}

      {gtmId && (
        <>
          <Script
            id="google-tag-manager-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                window.__ffLoadedGtmId = '${gtmId}';
                (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
                new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
                j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
                'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
                })(window,document,'script','dataLayer','${gtmId}');
              `,
            }}
          />
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
              title="Google Tag Manager"
            />
          </noscript>
        </>
      )}

      {tiktokId && (
        <Script
          id="tiktok-pixel-init"
          strategy="afterInteractive"
          onReady={flushPendingTikTokEvents}
          dangerouslySetInnerHTML={{
            __html: `
              !function (w, d, t) {
                w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];
                ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];
                ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};
                for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);
                ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};
                ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;
                ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};
                n=document.createElement("script");n.type="text/javascript";n.async=!0;n.src=r+"?sdkid="+e+"&lib="+t;
                e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
                ttq.load('${tiktokId}');
                ttq.page();
              }(window, document, 'ttq');
            `,
          }}
        />
      )}
    </>
  );
}
