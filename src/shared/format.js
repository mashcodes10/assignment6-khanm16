/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

// Small formatting helpers shared by the server and the client.

/** Milliseconds since the epoch for a date-like value, or null if invalid. */
export const toMillis = (date) => {
  if (date === null || date === undefined) return null;
  const ms = new Date(date).getTime();
  return Number.isFinite(ms) ? ms : null;
};

/** "1 card", "3 cards". */
export const plural = (count, word) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** "4 of hearts". */
export const cardName = (card) => `${card.value} of ${card.suit}`;

/** A running clock: "4:07" or "1:02:09". */
export const clock = (ms) => {
  if (ms === null || !Number.isFinite(ms)) return "—";
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

/** A length of time in words: "4m 7s", "1h 0m 9s". */
export const duration = (ms) => {
  if (ms === null || !Number.isFinite(ms)) return "—";
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours ? `${hours}h ` : ""}${hours || minutes ? `${minutes}m ` : ""}${seconds % 60}s`;
};
