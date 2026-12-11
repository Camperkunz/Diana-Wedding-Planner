'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  chooseConsent,
  getConsent,
  getServerConsent,
  openConsent,
  startConsent,
  subscribeConsent,
} from '../lib/consent';
import { GoogleAnalytics } from './google-analytics';

function useConsent() {
  return useSyncExternalStore(subscribeConsent, getConsent, getServerConsent);
}

/**
 * Google Analytics behind consent, plus the cookie card (see lib/consent.ts for
 * who is asked). Renders nothing on the server, so cached HTML is the same for
 * every visitor. `gaId` empty → no analytics, hence nothing to ask about.
 */
export function CookieConsent({ gaId }: { gaId?: string }) {
  const { analytics, open, focus } = useConsent();
  const acceptRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (gaId) void startConsent();
  }, [gaId]);

  useEffect(() => {
    if (open && focus) acceptRef.current?.focus({ preventScroll: true });
  }, [open, focus]);

  if (!gaId) return null;

  const button =
    'min-h-11 flex-1 rounded-sm border border-accent px-3 py-2 text-sm font-medium transition-colors duration-200';
  const link = 'text-accent underline underline-offset-2 hover:text-accent/80';

  return (
    <>
      {analytics ? <GoogleAnalytics id={gaId} /> : null}

      {open ? (
        <div
          role="dialog"
          aria-label="Témoins / Cookies"
          className="fixed inset-x-3 bottom-3 z-[45] rounded-sm border border-border bg-card p-5 shadow-xl sm:inset-x-auto sm:bottom-6 sm:left-6 sm:max-w-sm"
        >
          <p lang="fr" className="text-sm leading-relaxed text-foreground">
            Nous utilisons des témoins (Google Analytics) pour comprendre l’utilisation du site.{' '}
            <Link prefetch={false} href="/privacy#cookies" className={link}>
              En savoir plus
            </Link>
          </p>
          <p lang="en" className="mt-2 text-sm leading-relaxed text-muted-foreground">
            We use cookies (Google Analytics) to understand how the site is used.{' '}
            <Link prefetch={false} href="/privacy#cookies" className={link}>
              Learn more
            </Link>
          </p>
          <div className="mt-4 flex gap-3">
            <button
              ref={acceptRef}
              type="button"
              onClick={() => chooseConsent('granted')}
              className={`${button} bg-accent text-accent-foreground hover:bg-accent/90`}
            >
              Accepter / Accept
            </button>
            <button
              type="button"
              onClick={() => chooseConsent('denied')}
              className={`${button} bg-card text-accent hover:bg-accent/10`}
            >
              Refuser / Decline
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Footer link to change the choice; only for visitors who are asked at all. */
export function CookieSettingsLink() {
  const { asked } = useConsent();
  if (!asked) return null;

  return (
    <>
      <span aria-hidden="true" className="mx-2 text-primary-foreground/30">·</span>
      <button
        type="button"
        onClick={openConsent}
        className="group relative inline-block py-0.5 transition-colors duration-200 hover:text-white focus-visible:text-white"
      >
        Témoins / Cookies
        <span aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-px origin-left scale-x-0 bg-accent-overlay transition-transform duration-300 group-hover:scale-x-100 group-focus-visible:scale-x-100" />
      </button>
    </>
  );
}
