'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { flushPendingPixelEvents, trackPageView } from '@/lib/facebook-pixel';

const CACHE_KEY = 'ff_pixel_id';
const PIXEL_ID_RE = /^\d{5,20}$/;

function isValidPixelId(value: string | null | undefined): value is string {
  return Boolean(value && PIXEL_ID_RE.test(value.trim()));
}

export default function FacebookPixel({ initialPixelId = '' }: { initialPixelId?: string }) {
  const validInitial = isValidPixelId(initialPixelId) ? initialPixelId.trim() : '';
  const [pixelId, setPixelId] = useState<string>(validInitial);
  const pathname = usePathname();
  const initialPathRef = useRef(true);

  useEffect(() => {
    // 1. Prefer SSR initialPixelId (instant on first load) and mirror to localStorage
    if (validInitial) {
      try { localStorage.setItem(CACHE_KEY, validInitial); } catch { /* ignore */ }
      setPixelId(validInitial);
    } else {
      const cached = typeof window !== 'undefined'
        ? localStorage.getItem(CACHE_KEY)?.trim()
        : null;
      if (isValidPixelId(cached)) {
        setPixelId(cached);
      }
    }

    // 2. Sync with /api/settings on idle so admin updates/removals apply live
    let cancelled = false;
    const syncPixel = () => {
      if (cancelled) return;
      fetch('/api/settings', { cache: 'no-store' })
        .then(r => {
          if (!r.ok) throw new Error('settings fetch failed');
          return r.json();
        })
        .then((d: { fbPixelId?: string }) => {
          if (cancelled) return;
          const id = d.fbPixelId?.trim() || '';
          if (isValidPixelId(id)) {
            try { localStorage.setItem(CACHE_KEY, id); } catch { /* ignore */ }
            setPixelId(id);
          } else {
            try { localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
            setPixelId('');
          }
        })
        .catch(() => {
          if (cancelled || validInitial) return;
          const envId = process.env.NEXT_PUBLIC_FB_PIXEL_ID?.trim();
          if (isValidPixelId(envId)) { setPixelId(envId); }
        });
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(syncPixel, { timeout: 1500 });
      return () => { cancelled = true; w.cancelIdleCallback?.(id); };
    }
    const timer = window.setTimeout(syncPixel, 200);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [validInitial]);

  // Flush any queued events as soon as pixelId is active and fbq exists
  useEffect(() => {
    if (!isValidPixelId(pixelId)) return;
    if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
      flushPendingPixelEvents();
      return;
    }
    const poll = window.setInterval(() => {
      if (typeof window.fbq === 'function') {
        flushPendingPixelEvents();
        window.clearInterval(poll);
      }
    }, 100);
    const stop = window.setTimeout(() => window.clearInterval(poll), 5000);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(stop);
    };
  }, [pixelId]);

  // Track SPA route navigations (initial PageView is fired by init script)
  useEffect(() => {
    if (!isValidPixelId(pixelId)) return;
    if (initialPathRef.current) {
      initialPathRef.current = false;
      return;
    }
    trackPageView();
  }, [pathname, pixelId]);

  if (!isValidPixelId(pixelId)) return null;

  return (
    <>
      <Script
        id="fb-pixel-init"
        strategy="afterInteractive"
        onReady={flushPendingPixelEvents}
        dangerouslySetInnerHTML={{
          __html: `
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${pixelId}');
            fbq('track', 'PageView');
          `,
        }}
      />
      <noscript>
        { }
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  );
}
