import React from "react";
import { NavLink } from "react-router-dom";

const Icon = ({ d }) => (
  <svg
    aria-hidden="true"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);

const icons = {
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  play: "M6 3h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM21 8v12a2 2 0 0 1-2 2H9",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
};

export const displayName = (user) =>
  [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username;

export const initials = (user) => {
  const name = displayName(user) || "";
  const parts = name.split(/\s+/).filter(Boolean);
  return (
    (parts.length > 1
      ? parts[0][0] + parts[parts.length - 1][0]
      : name.slice(0, 2)) || "?"
  ).toUpperCase();
};

export const Brand = ({ to = "/" }) => (
  <NavLink to={to} className="brand" aria-label="GrahamCard home">
    <span className="brand-mark" aria-hidden="true">
      ♠
    </span>
    <span className="brand-name">GrahamCard</span>
  </NavLink>
);

const navItems = (username) => [
  { to: `/profile/${username}`, label: "Profile", icon: icons.profile },
  { to: "/start", label: "New game", icon: icons.play },
  { to: "/edit", label: "Edit profile", icon: icons.edit },
];

const navClass = ({ isActive }) => (isActive ? "active" : undefined);

// Signed-in layout: a sidebar on desktop; a top bar and tab bar on phones.
export const AppShell = ({ user, children }) => {
  const items = navItems(user.username);
  const name = displayName(user);
  return (
    <div className="app">
      <aside className="sidebar">
        <Brand to={`/profile/${user.username}`} />
        <nav className="nav" aria-label="Main">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClass}>
              <Icon d={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="me">
          <NavLink to={`/profile/${user.username}`} className="me-row">
            <span className="avatar" aria-hidden="true">
              {initials(user)}
            </span>
            <span>
              <b>{name}</b>
              {user.city ? <small>{user.city}</small> : null}
            </span>
          </NavLink>
          <div className="nav">
            <NavLink to="/logout">
              <Icon d={icons.out} />
              Log out
            </NavLink>
          </div>
        </div>
      </aside>
      <header className="topbar">
        <Brand to={`/profile/${user.username}`} />
        <NavLink to={`/profile/${user.username}`} className="me-row">
          <span className="avatar" aria-hidden="true">
            {initials(user)}
          </span>
          <span>
            <b>{name}</b>
            {user.city ? <small>{user.city}</small> : null}
          </span>
        </NavLink>
        <NavLink to="/logout" className="icon-btn" aria-label="Log out">
          <Icon d={icons.out} />
        </NavLink>
      </header>
      <main className="main">{children}</main>
      <nav className="tabbar" aria-label="Main">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} className={navClass}>
            <Icon d={item.icon} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

// Visitors can still open public profiles and results.
export const PublicShell = ({ children }) => (
  <div>
    <header className="public-bar">
      <Brand />
      <nav aria-label="Account">
        <NavLink to="/login" className="btn secondary sm">
          Log in
        </NavLink>
        <NavLink to="/register" className="btn sm">
          Register
        </NavLink>
      </nav>
    </header>
    <main className="public-main">{children}</main>
  </div>
);

export const Shell = ({ user, children }) =>
  user?.username ? (
    <AppShell user={user}>{children}</AppShell>
  ) : (
    <PublicShell>{children}</PublicShell>
  );
