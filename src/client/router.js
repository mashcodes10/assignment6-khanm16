/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

// A small History API router covering what this app needs: exact path
// patterns with :params, links that know when they are active, and
// programmatic navigation. It mirrors the react-router-dom names it replaces.
import { toChildArray, createContext } from "preact";
import { useContext, useEffect, useMemo, useState } from "preact/hooks";
import { matchPath } from "./match-path.js";

const RouterContext = createContext({
  path: "/",
  params: {},
  navigate: () => {},
});

export const BrowserRouter = ({ children }) => {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const sync = () => setPath(window.location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const navigate = useMemo(
    () =>
      (to, { replace = false } = {}) => {
        window.history[replace ? "replaceState" : "pushState"](null, "", to);
        setPath(window.location.pathname);
        window.scrollTo(0, 0);
      },
    [],
  );
  const value = useMemo(
    () => ({ path, params: {}, navigate }),
    [path, navigate],
  );
  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  );
};

// Declares a route; <Routes> reads its props and renders the first match.
export const Route = () => null;

export const Routes = ({ children }) => {
  const router = useContext(RouterContext);
  for (const route of toChildArray(children)) {
    const { index, path, element } = route.props;
    const params = index
      ? router.path === "/"
        ? {}
        : null
      : matchPath(path, router.path);
    if (params)
      return (
        <RouterContext.Provider value={{ ...router, params }}>
          {element}
        </RouterContext.Provider>
      );
  }
  return null;
};

export const useParams = () => useContext(RouterContext).params;
export const useNavigate = () => useContext(RouterContext).navigate;

export const Navigate = ({ to, replace = false }) => {
  const navigate = useNavigate();
  useEffect(() => navigate(to, { replace }), [navigate, to, replace]);
  return null;
};

// An <a> that navigates in-app; className may be a function of { isActive }.
export const NavLink = ({ to, className, onClick, children, ...rest }) => {
  const { path, navigate } = useContext(RouterContext);
  const isActive = path === to;
  return (
    <a
      {...rest}
      href={to}
      aria-current={isActive ? "page" : undefined}
      className={
        typeof className === "function" ? className({ isActive }) : className
      }
      onClick={(event) => {
        onClick?.(event);
        // Let the browser handle new-tab clicks and other modified clicks.
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
};
