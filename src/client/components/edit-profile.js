import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import styled from "styled-components";
import { FormBase, FormLabel, FormInput, FormButton } from "./shared.js";

const EditBase = styled.section`
  grid-area: main;
  width: 100%;
  max-width: 720px;
  padding: 1rem;
  box-sizing: border-box;
  button:disabled {
    opacity: 0.6;
  }
`;

const fields = [
  { name: "first_name", label: "First name", autocomplete: "given-name" },
  { name: "last_name", label: "Last name", autocomplete: "family-name" },
  { name: "city", label: "City", autocomplete: "address-level2" },
];

export const EditProfile = ({ username, onSaved }) => {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    first_name: "",
    last_name: "",
    city: "",
  });
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch(
          `/v1/user/${encodeURIComponent(username)}`,
          { cache: "no-store" },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Unable to load profile");
        if (!cancelled) {
          setValues(
            Object.fromEntries(
              fields.map(({ name }) => [name, data[name] || ""]),
            ),
          );
          setLoaded(true);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [username]);

  const save = async (event) => {
    event.preventDefault();
    if (!loaded || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/v1/user", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Unable to save profile");
      }
      // Fetch canonical saved values and refresh the header before navigating.
      await onSaved(username);
      navigate(`/profile/${username}`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <EditBase aria-busy={loading || saving}>
      <h1>Edit profile</h1>
      <p>Update the name and city shown on your public profile.</p>
      {loading && <p role="status">Loading profile…</p>}
      {error && <p role="alert">{error}</p>}
      <FormBase onSubmit={save}>
        {fields.map(({ name, label, autocomplete }) => (
          <React.Fragment key={name}>
            <FormLabel htmlFor={name}>{label}:</FormLabel>
            <FormInput
              id={name}
              name={name}
              autoComplete={autocomplete}
              value={values[name]}
              maxLength={100}
              pattern="[^<>]*"
              title="Use plain text without angle brackets."
              disabled={loading || saving}
              onChange={(event) =>
                setValues({ ...values, [name]: event.target.value })
              }
            />
          </React.Fragment>
        ))}
        <div />
        <div>
          <FormButton type="submit" disabled={!loaded || saving}>
            {saving ? "Saving…" : "Save profile"}
          </FormButton>
          <p>
            <NavLink to={`/profile/${username}`}>Cancel</NavLink>
          </p>
        </div>
      </FormBase>
    </EditBase>
  );
};
