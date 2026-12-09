/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { Fragment, useState, useEffect } from "react";
import { NavLink, useParams } from "react-router-dom";
import styled from "styled-components";
import { GravHash } from "./header.js";
import { GameList } from "./game-list.js";
import {
  ErrorMessage,
  InfoBlock,
  InfoData,
  InfoLabels,
  ShortP,
} from "./shared.js";

const ProfileBlockBase = styled.div`
  display: grid;
  grid-template-columns: auto;
  grid-template-rows: auto;
  grid-template-areas: "pic" "profile";
  padding: 1em;

  @media (min-width: 500px) {
    grid-template-columns: auto 1fr;
    grid-template-areas: "pic profile";
    padding: 2em;
  }
`;

const ProfileImage = styled.img`
  grid-area: pic;
  max-width: 150px;
  padding: 1em;
  @media (min-width: 500px) {
    padding: 0.5em;
    max-width: 200px;
  }
`;

const ProfileBlock = (props) => {
  return (
    <ProfileBlockBase>
      <ProfileImage
        src={GravHash(props.primary_email, 200)}
        alt={`${props.username}'s avatar`}
      />
      <InfoBlock>
        <InfoLabels>
          <p>Username:</p>
          <p>First Name:</p>
          <p>Last Name:</p>
          <p>City:</p>
          <p>Email Address:</p>
        </InfoLabels>
        <InfoData>
          <ShortP>{props.username}</ShortP>
          <ShortP>{props.first_name}</ShortP>
          <ShortP>{props.last_name}</ShortP>
          <ShortP>{props.city}</ShortP>
          <ShortP>{props.primary_email}</ShortP>
        </InfoData>
      </InfoBlock>
    </ProfileBlockBase>
  );
};

const EditLinkBase = styled.div`
  grid-area: sb;
  display: block;
  padding: 1em 0.5em;
  & > a {
    cursor: pointer;
  }
  @media (min-width: 500px) {
    display: inherit;
  }
`;

const EditLink = ({ show }) => {
  return show ? (
    <EditLinkBase>
      <NavLink to="/edit">Edit Profile</NavLink>
    </EditLinkBase>
  ) : null;
};

const ProfileBase = styled.div`
  grid-area: main;
  display: flex;
  flex-direction: column;
  justify-content: center;
`;

export const Profile = (props) => {
  const { username } = useParams();
  let [state, setState] = useState({
    username: "",
    first_name: "",
    last_name: "",
    primary_email: "",
    city: "",
    games: [],
    error: "",
  });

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
        if (!cancelled) setState({ ...data, error: "" });
      } catch (err) {
        if (!cancelled)
          setState((previous) => ({ ...previous, error: err.message }));
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [username]);

  // Is the logged-in user viewing their own profile
  const isUser = state.username === props.currentUser;
  return (
    <Fragment>
      <EditLink show={isUser} />
      <ProfileBase>
        <ErrorMessage msg={state.error} hide={!state.error} />
        <ProfileBlock {...state} />
        <GameList toCreateGame={isUser} games={state.games} />
      </ProfileBase>
    </Fragment>
  );
};
