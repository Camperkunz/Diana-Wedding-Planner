/**
 * Analytics consent, kept entirely in the visitor's browser.
 *
 * Quebec (Law 25) and visitors outside Canada are asked before Google Analytics
 * loads; the rest of Canada gets analytics straight away, with no banner.
 *
 * Pages are ISR-cached and identical for everyone, so the region cannot be decided
 * while rendering: the browser asks `/api/consent-region` once per tab session.
 * Anything unexpected (blocked request, error) counts as "must ask".
 */

export type ConsentChoice = 'granted' | 'denied';

export type ConsentState = {
  /** Analytics may run. */
  analytics: boolean;
  /** This visitor has to be asked, so the footer offers the "Cookies" link. */
  asked: boolean;
  /** The cookie card is on screen. */
  open: boolean;
  /** Opened from the footer: the card takes keyboard focus. */
  focus: boolean;
};

const CHOICE_KEY = 'dv_consent_v1';
const REGION_KEY = 'dv_consent_region';
const REGION_TIMEOUT_MS = 5000;

const INITIAL: ConsentState = { analytics: false, asked: false, open: false, focus: false };

let state = INITIAL;
let started = false;
/** Choice of this page view, for browsers that block localStorage. */
let memoryChoice: ConsentChoice | null = null;
const listeners = new Set<() => void>();

function update(next: Partial<ConsentState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getConsent = () => state;
export const getServerConsent = () => INITIAL;

function readChoice(): ConsentChoice | null {
  try {
    const value = JSON.parse(localStorage.getItem(CHOICE_KEY) || '{}').v;
    return value === 'granted' || value === 'denied' ? value : memoryChoice;
  } catch {
    return memoryChoice;
  }
}

function saveChoice(choice: ConsentChoice) {
  memoryChoice = choice;
  try {
    localStorage.setItem(
      CHOICE_KEY,
      JSON.stringify({ v: choice, t: new Date().toISOString().slice(0, 10) })
    );
  } catch {
    // Storage blocked: the choice holds for this page view only.
  }
}

/** Removes the `_ga` / `_ga_*` cookies, whichever domain level they were set on. */
function dropAnalyticsCookies() {
  const host = location.hostname.replace(/^www\./, '');
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of ['', `; domain=${host}`, `; domain=.${host}`]) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}

async function mustAsk(): Promise<boolean> {
  // French-first browser: catches Gatineau visitors whose IP looks like Ottawa.
  if (/^fr\b/i.test(navigator.language || '')) return true;

  try {
    const known = sessionStorage.getItem(REGION_KEY);
    if (known) return known !== 'free';
  } catch {
    // Storage blocked: ask the server again.
  }

  try {
    const response = await fetch('/api/consent-region', {
      signal: AbortSignal.timeout(REGION_TIMEOUT_MS),
    });
    if (!response.ok) return true;
    const data = (await response.json()) as { required?: boolean };
    const required = data.required !== false;
    try {
      sessionStorage.setItem(REGION_KEY, required ? 'ask' : 'free');
    } catch {
      // Not remembered; harmless.
    }
    return required;
  } catch {
    return true;
  }
}

/** Runs once per page load, however many components call it. */
export async function startConsent() {
  if (started) return;
  started = true;

  const choice = readChoice();
  if (choice) {
    update({ asked: true, analytics: choice === 'granted' });
    return;
  }

  if (await mustAsk()) {
    // Cookies left from before the banner existed were set without consent.
    dropAnalyticsCookies();
    update({ asked: true, open: true });
  } else {
    update({ analytics: true });
  }
}

export function chooseConsent(choice: ConsentChoice) {
  const wasRunning = state.analytics;
  saveChoice(choice);

  if (choice === 'denied' && wasRunning) {
    // gtag.js is already on the page; only a clean reload really stops it.
    dropAnalyticsCookies();
    location.reload();
    return;
  }
  update({ analytics: choice === 'granted', open: false, focus: false });
}

export function openConsent() {
  update({ open: true, focus: true });
}
