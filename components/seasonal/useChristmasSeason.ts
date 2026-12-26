'use client';

import { useSyncExternalStore } from 'react';
import { isChristmasSeason, parsePreview } from '@/lib/seasonal/christmas';

const PREVIEW_STORAGE_KEY = 'xmas_preview';

/**
 * `?xmas=1` / `?xmas=0` override the date for this browser tab, and the choice is
 * kept in sessionStorage so it survives navigating away from the page that had
 * the parameter. Idempotent, so it is safe to run on every snapshot read.
 */
function previewOverride(): boolean | null {
  try {
    const fromUrl = parsePreview(window.location.search);
    if (fromUrl === 'on') sessionStorage.setItem(PREVIEW_STORAGE_KEY, '1');
    else if (fromUrl === 'off') sessionStorage.setItem(PREVIEW_STORAGE_KEY, '0');
    const stored = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
    return stored === '1' ? true : stored === '0' ? false : null;
  } catch {
    return null;
  }
}

function inSeasonNow(): boolean {
  return previewOverride() ?? isChristmasSeason(new Date());
}

// Nothing to subscribe to: the answer only changes at midnight, and a page left
// open across the season boundary can simply wait for its next load.
const subscribe = () => () => {};

/**
 * True during the Christmas season in the visitor's local time. Always false on
 * the server and during hydration, so statically built pages never mismatch; the
 * client re-renders with the real answer right after.
 */
export function useChristmasSeason(): boolean {
  return useSyncExternalStore(subscribe, inSeasonNow, () => false);
}
