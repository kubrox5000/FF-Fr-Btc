'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  flushPendingGoogleAdsEvents,
  flushPendingTikTokEvents,
  setActiveGoogleAdsConfig,
} from '@/lib/facebook-pixel';
import { getClientSettings } from '@/lib/settings-client';

const GADS_ID_KEY = 'ff_gads_id';
const GADS_LABEL_KEY = 'ff_gads_label';
const TIKTOK_ID_KEY = 'ff_tiktok_pixel_id';

const GADS_ID_RE = /^AW-\d{6,15}$/;
const GADS_LABEL_RE = /^[A-Za-z0-9_-]{4,40}$/;
const TIKTOK_ID_RE = /^[A-Za-z0-9]{10,32}$/;

function validGadsId(v: string | null | undefined): string {
  const clean = v?.trim().toUpperCase() || '';
  return GADS_ID_RE.test(clean) ? clean : '';
}

function validGadsLabel(v: string | null | undefined): string {
  const clean = v?.trim() || '';
  return GADS_LABEL_RE.test(clean) ? clean : '';
}

function validTikTokId(v: string | null | undefined): string {
  const clean = v?.trim().toUpperCase() || '';
  return TIKTOK_ID_RE.test(clean) ? clean : '';
}

interface AdPixelsProps {
  initialGoogleAdsId?: string;
  initialGoogleAdsLabel?: string;
  initialTikTokPixelId?: string;
}

export default function AdPixels({
  initialGoogleAdsId = '',
  initialGoogleAdsLabel = '',
  initialTikTokPixelId = '',
}: AdPixelsProps) {
  const [gadsId, setGadsId] = useState(() => validGadsId(initialGoogleAdsId));
  const [gadsLabel, setGadsLabel] = useState(() => validGadsLabel(initialGoogleAdsLabel));
  const [tiktokId, setTiktokId] = useState(() => validTikTokId(initialTikTokPixelId));
  const pathname = usePathname();
  const initialPathRef = useRef(true);

  useEffect(() => {
    const initG = validGadsId(initialGoogleAdsId);
    const initL = validGadsLabel(initialGoogleAdsLabel);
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
          const nextT = validTikTokId(d.tiktokPixelId);

          setGadsId(nextG);
          setGadsLabel(nextL);
          setTiktokId(nextT);

          try {
            if (nextG) localStorage.setItem(GADS_ID_KEY, nextG);
            else localStorage.removeItem(GADS_ID_KEY);
            if (nextL) localStorage.setItem(GADS_LABEL_KEY, nextL);
            else localStorage.removeItem(GADS_LABEL_KEY);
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
  }, [initialGoogleAdsId, initialGoogleAdsLabel, initialTikTokPixelId]);

  useEffect(() => {
    setActiveGoogleAdsConfig(gadsId, gadsLabel);
  }, [gadsId, gadsLabel]);

  // Flush queued Google Ads events once gtag is available
  useEffect(() => {
    if (!gadsId) return;
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      flushPendingGoogleAdsEvents();
      return;
    }
    const poll = window.setInterval(() => {
      if (typeof window.gtag === 'function') {
        flushPendingGoogleAdsEvents();
        window.clearInterval(poll);
      }
    }, 150);
    const stop = window.setTimeout(() => window.clearInterval(poll), 5000);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(stop);
    };
  }, [gadsId]);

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

  // Note: SPA route-change PageView for Google Ads & TikTok is triggered by FacebookPixel's route effect
  // when FB Pixel is active; if FB Pixel is NOT active, trigger it here cleanly on navigation.
  useEffect(() => {
    if (!gadsId && !tiktokId) return;
    if (initialPathRef.current) {
      initialPathRef.current = false;
      return;
    }
    if (typeof window === 'undefined' || typeof window.fbq === 'function') return;
    if (gadsId && typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', { page_path: pathname });
    }
    if (tiktokId && typeof window.ttq?.page === 'function') {
      window.ttq.page();
    }
  }, [pathname, gadsId, tiktokId]);

  if (!gadsId && !tiktokId) return null;

  return (
    <>
      {gadsId && (
        <>
          <Script
            id="google-ads-src"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gadsId)}`}
          />
          <Script
            id="google-ads-init"
            strategy="afterInteractive"
            onReady={flushPendingGoogleAdsEvents}
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                window.gtag = window.gtag || gtag;
                gtag('js', new Date());
                gtag('config', '${gadsId}');
              `,
            }}
          />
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
