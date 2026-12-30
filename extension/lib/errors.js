import { t } from "./i18n.js";

/** An error people can read. It keeps its key, so saved errors follow the language. */
export class AppError extends Error {
  constructor(key, params) {
    super(t(key, params));
    this.key = key;
    this.params = params;
  }
}

/** The page can't be read: it is gone, it has no price, or the site does not allow it. */
export class ReadError extends AppError {}

/** The site refused us. We stop asking for a while instead of insisting. */
export class BlockedError extends AppError {}

/** How an error is saved, and how it is shown later. */
export const storeError = (error) => (error.key ? { key: error.key, params: error.params } : error.message);
export const errorText = (stored) => (stored?.key ? t(stored.key, stored.params) : stored);
