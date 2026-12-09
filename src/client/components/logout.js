/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

export const Logout = ({ logOut }) => {
  let navigate = useNavigate();
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    const logout = async () => {
      try {
        const response = await fetch("/v1/session", { method: "DELETE" });
        if (!response.ok) throw new Error("Unable to log out. Please retry.");
        if (!cancelled) {
          logOut();
          navigate("/login", { replace: true });
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    };
    logout();
    return () => {
      cancelled = true;
    };
  }, [logOut, navigate]);
  return <p role="status">{error || "Logging out…"}</p>;
};
