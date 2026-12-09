/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";

import { ErrorMessage, FormButton } from "./shared.js";

const gameNames = ["klondike"];

const GameTypesBase = styled.div`
  display: flex;
  flex-direction: column;
  margin-right: 1em;
`;

const GameTypes = ({ game, onChange }) => {
  const games = gameNames.map((g, i) => (
    <GameChoice key={i} game={g} selected={game === g} onChange={onChange} />
  ));
  return <GameTypesBase>{games}</GameTypesBase>;
};

const GameLabel = styled.label``;

const GameTypeInput = styled.input``;

const GameChoice = ({ game, selected, onChange }) => {
  return (
    <GameLabel>
      <GameTypeInput
        type="radio"
        name="game"
        value={game}
        checked={selected}
        onChange={onChange}
      />
      {game}
    </GameLabel>
  );
};

const StartBase = styled.div`
  grid-area: main;
  margin: 32px auto;
  padding: 24px;
  background: #fffdf8;
  border: 1px solid #dce1d5;
  border-radius: 16px;
`;

const StartForm = styled.form`
  display: flex;
  margin: 1em;
`;

const StartOptions = styled.div`
  display: flex;
  flex-flow: column;
  & > div {
    margin-bottom: 1em;
  }
  & > div > label {
    margin-right: 0.5em;
  }
`;

export const Start = () => {
  let navigate = useNavigate();
  let [state, setState] = useState({
    game: "klondike",
    draw: "Draw 1",
    color: "Red",
  });
  let [error, setError] = useState("");

  const onSubmit = async (ev) => {
    ev.preventDefault();
    const response = await fetch("/v1/game", {
      body: JSON.stringify({
        game: state.game,
        draw: state.draw,
        color: state.color,
      }),
      method: "POST",
      credentials: "include",
      headers: {
        "content-type": "application/json",
      },
    });
    const data = await response.json();
    if (response.ok) {
      navigate(`/game/${data.id}`);
    } else {
      setError(`Error: ${data.error}`);
    }
  };

  const onChange = (ev) =>
    setState({
      ...state,
      [ev.target.name]: ev.target.value,
    });

  return (
    <StartBase>
      <ErrorMessage msg={error} />
      <h2>Create a new game</h2>
      <StartForm>
        <GameTypes game={state.game} onChange={onChange} />
        <StartOptions>
          <div>
            <label htmlFor="draw">Draw:</label>
            <select
              id="draw"
              name="draw"
              disabled={"hearts" === state.game}
              onChange={onChange}
            >
              <option>Draw 1</option>
              <option>Draw 3</option>
            </select>
          </div>
        </StartOptions>
      </StartForm>
      <FormButton id="startBtn" onClick={onSubmit}>
        Start
      </FormButton>
    </StartBase>
  );
};

Start.propTypes = {};

export default Start;
