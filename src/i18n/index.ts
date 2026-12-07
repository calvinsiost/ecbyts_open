// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-093).

import type { SupportedLocale } from '../contracts/types.ts';
import {
  BOOT_DICTIONARIES,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  ensureLocaleLoaded,
  isLocaleLoaded,
  isRtlLocale,
  registerExtraLocaleDictionaries,
  t,
  type BootLocaleCode,
  type ExtraLocaleCode,
  type LocaleDictionary,
  type TranslationKey,
} from './bootCore.ts';
import { EXTRA_LOCALE_DICTIONARIES } from './extraLocales.ts';

registerExtraLocaleDictionaries(EXTRA_LOCALE_DICTIONARIES);

export const ALL_DICTIONARIES: Readonly<Record<SupportedLocale, LocaleDictionary>> = Object.freeze({
  ...BOOT_DICTIONARIES,
  ...EXTRA_LOCALE_DICTIONARIES,
});

export {
  BOOT_DICTIONARIES,
  EXTRA_LOCALE_DICTIONARIES,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  ensureLocaleLoaded,
  isLocaleLoaded,
  isRtlLocale,
  registerExtraLocaleDictionaries,
  t,
};
export type { BootLocaleCode, ExtraLocaleCode, LocaleDictionary, TranslationKey };
