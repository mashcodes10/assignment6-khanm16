/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import { useEffect, useState } from "preact/hooks";

export const GitHubIcon = () => (
  <svg
    aria-hidden="true"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z" />
  </svg>
);

// null while checking, then true or false.
export const useGitHubEnabled = () => {
  const [enabled, setEnabled] = useState(null);
  useEffect(() => {
    let active = true;
    fetch("/v1/auth/github/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { enabled: false }))
      .then((data) => {
        if (active) setEnabled(data.enabled);
      })
      .catch(() => {
        if (active) setEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return enabled;
};

export const GitHubLogin = () => {
  const enabled = useGitHubEnabled();
  return (
    <>
      {enabled ? (
        <a href="/v1/auth/github" className="btn dark block">
          <GitHubIcon />
          Continue with GitHub
        </a>
      ) : (
        <p className="muted small" role="status">
          {enabled === null
            ? "Checking GitHub sign-in…"
            : "GitHub sign-in is currently unavailable."}
        </p>
      )}
      <p className="muted small">
        Register or log in with GitHub; your profile is filled in automatically.
      </p>
      <div className="divider">or use your username</div>
    </>
  );
};
