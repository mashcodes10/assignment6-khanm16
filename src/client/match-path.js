/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

/**
 * Match a pattern such as "/profile/:username" against a path.
 * @returns {object|null} The decoded params, or null when it does not match.
 */
export const matchPath = (pattern, path) => {
  const want = pattern.split("/").filter(Boolean);
  const have = path.split("/").filter(Boolean);
  if (want.length !== have.length) return null;
  const params = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(":")) {
      try {
        params[want[i].slice(1)] = decodeURIComponent(have[i]);
      } catch {
        return null;
      }
    } else if (want[i] !== have[i]) return null;
  }
  return params;
};
