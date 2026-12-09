import React, { useEffect, useState } from "react";

export const GitHubLogin = () => {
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
  return (
    <div style={{ margin: "1rem 0" }}>
      {enabled ? (
        <a
          href="/v1/auth/github"
          style={{
            display: "inline-block",
            background: "#24292f",
            color: "white",
            padding: "12px 20px",
            borderRadius: 8,
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          Continue with GitHub
        </a>
      ) : (
        <span>
          {enabled === null
            ? "Checking GitHub sign-in…"
            : "GitHub sign-in is currently unavailable."}
        </span>
      )}
      <p>
        Register or log in with your GitHub account. Your profile is filled in
        automatically.
      </p>
      <p>Or use your Solitaire username and password below.</p>
    </div>
  );
};
