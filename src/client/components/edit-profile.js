import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { displayName, initials } from "./shell.js";

const fields = [
  { name: "first_name", label: "First name", autocomplete: "given-name" },
  { name: "last_name", label: "Last name", autocomplete: "family-name" },
  { name: "city", label: "City", autocomplete: "address-level2" },
];

const Input = ({ name, label, autocomplete, values, setValues, disabled }) => (
  <div className="field">
    <label htmlFor={name}>{label}</label>
    <input
      id={name}
      name={name}
      autoComplete={autocomplete}
      value={values[name]}
      maxLength={100}
      pattern="[^<>]*"
      title="Use plain text without angle brackets."
      disabled={disabled}
      onChange={(event) => setValues({ ...values, [name]: event.target.value })}
    />
  </div>
);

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
      // Fetch canonical saved values and refresh the shell before navigating.
      await onSaved(username);
      navigate(`/profile/${username}`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const disabled = loading || saving;
  const preview = { ...values, username };

  return (
    <section className="stack" aria-busy={disabled} style={{ gap: 24 }}>
      <div className="page-head">
        <div>
          <h1>Edit profile</h1>
          <span className="muted">
            Update the name and city on your public profile.
          </span>
        </div>
      </div>
      {loading && <p role="status">Loading profile…</p>}
      {error && <p role="alert">{error}</p>}
      <div className="edit-grid">
        <form className="panel stack" onSubmit={save}>
          <div className="row2">
            <Input
              {...fields[0]}
              values={values}
              setValues={setValues}
              disabled={disabled}
            />
            <Input
              {...fields[1]}
              values={values}
              setValues={setValues}
              disabled={disabled}
            />
          </div>
          <Input
            {...fields[2]}
            values={values}
            setValues={setValues}
            disabled={disabled}
          />
          <p className="muted small">
            Plain text, up to 100 characters each. Your username and email can’t
            be changed here.
          </p>
          <div className="actions">
            <button type="submit" className="btn" disabled={!loaded || saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
            <NavLink to={`/profile/${username}`} className="btn secondary">
              Cancel
            </NavLink>
          </div>
        </form>
        <aside className="preview" aria-label="Public preview">
          <span className="eyebrow">How others see you</span>
          <div className="profile-head" style={{ gap: 14 }}>
            <span
              className="avatar lg"
              aria-hidden="true"
              style={{ background: "#fff" }}
            >
              {initials(preview)}
            </span>
            <div className="who" style={{ minWidth: 0 }}>
              <b style={{ font: "600 19px var(--head)" }}>
                {displayName(preview)}
              </b>
              <span className="muted small">
                {[`@${username}`, values.city].filter(Boolean).join(" · ")}
              </span>
            </div>
          </div>
          <p className="muted small">
            Shown on your profile, in the sidebar, and next to your moves on
            Results pages.
          </p>
        </aside>
      </div>
    </section>
  );
};
