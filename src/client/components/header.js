/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { Fragment } from "react";
import styled from "styled-components";
import { NavLink } from "react-router-dom";
import md5 from "md5";

/**
 * @return {string}
 */
export function GravHash(email, size) {
  let hash = email && email.replace(/^\s+/, "").replace(/\s+$/, "");
  hash = hash && hash.toLowerCase();
  hash = hash && md5(hash);
  return `https://www.gravatar.com/avatar/${hash}?size=${size}`;
}

const fontColor = "#f7f4e9";

const HeaderLeftBase = styled.div`
  flex-grow: 1;
  font-family: Georgia, serif;
  letter-spacing: -0.04em;
  font-size: 1.2rem;
  & > h2 {
    color: ${fontColor};
    margin: 0.75em 0 0.75em 0.5em;
  }
  & > a {
    text-decoration: none;
    & > h2 {
      color: ${fontColor};
      margin: 0.75em 0 0.75em 0.5em;
    }
  }
`;

const HeaderLeft = ({ user }) => {
  return (
    <HeaderLeftBase>
      {user !== "" ? (
        <NavLink to={`/profile/${user}`}>
          <h2>GrahamCard</h2>
        </NavLink>
      ) : (
        <h2>GrahamCard</h2>
      )}
    </HeaderLeftBase>
  );
};

const HeaderRightBase = styled.div`
  display: flex;
  flex-direction: ${(props) => (props.$vertical ? "row" : "column")};
  justify-content: center;
  align-items: ${(props) => (props.$vertical ? "center" : "flex-end")};
  padding-right: 0.5em;
  gap: 12px;
  font-size: 0.85rem;
  max-width: 70%;
  min-width: 0;
  flex-wrap: wrap;
  & > a {
    overflow-wrap: anywhere;
  }
  @media (max-width: 600px) {
    max-width: 100%;
    width: 100%;
    flex-wrap: nowrap;
    flex-direction: row;
    justify-content: space-between;
    font-size: 0.75rem;
    img {
      width: 32px;
    }
  }
  & > a {
    color: ${fontColor};
    padding-right: ${(props) => (props.$vertical ? "0.5em" : "0")};
  }
`;

const HeaderRight = ({ user, email, displayName, city }) => {
  const isLoggedIn = user !== "";
  return (
    <HeaderRightBase $vertical={isLoggedIn}>
      {isLoggedIn ? (
        <Fragment>
          <NavLink to={`/profile/${user}`} aria-label="Your profile">
            {displayName || user}
            {city ? ` · ${city}` : ""}
          </NavLink>
          <NavLink to="/logout">Log Out</NavLink>
          <NavLink to={`/profile/${user}`}>
            <img alt="go to profile" src={GravHash(email, 40)} />
          </NavLink>
        </Fragment>
      ) : (
        <Fragment>
          <NavLink id="loginLink" to="/login">
            Log In
          </NavLink>
          <NavLink id="regLink" to="/register">
            Register
          </NavLink>
        </Fragment>
      )}
    </HeaderRightBase>
  );
};

const HeaderBase = styled.header`
  grid-area: hd;
  display: flex;
  background: #164a3d;
  padding: 12px max(20px, calc((100vw - 1180px) / 2));
  align-items: center;
  gap: 20px;
  border-bottom: 3px solid #c9a76a;
  min-height: 80px;
  img {
    border-radius: 50%;
    border: 2px solid #c9a76a;
  }
  a {
    text-decoration: none;
  }
  @media (max-width: 600px) {
    padding: 12px;
    flex-wrap: wrap;
    gap: 4px;
  }
`;

export const Header = ({
  user = "",
  email = "",
  displayName = "",
  city = "",
}) => (
  <HeaderBase>
    <HeaderLeft user={user} />
    <HeaderRight
      user={user}
      email={email}
      displayName={displayName}
      city={city}
    />
  </HeaderBase>
);
