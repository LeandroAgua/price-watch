export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

/** "2027-03-12", in your time zone. */
export const isoDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const isDay = (text) => /^\d{4}-\d\d-\d\d$/.test(text ?? "") && !Number.isNaN(Date.parse(text));

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
