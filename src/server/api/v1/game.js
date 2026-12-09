/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import Joi from "joi";
import {
  gameVersion,
  historyChange,
  historyControls,
} from "../../game-history.js";
import { gameOutcome } from "../../../shared/endgame.js";
import {
  initialState,
  validateMove,
  shuffleCards,
  filterGameForProfile,
} from "../../solitare.js";
import { prepareMoveHistory } from "../../results.js";
import { replayGame } from "../../replay.js";
import { publicBoard } from "../../public-board.js";
import mongoose from "mongoose";

// Schema for new game validation
const newGameSchema = Joi.object({
  game: Joi.string().lowercase().valid("klondike").required(),
  color: Joi.string().lowercase().required(),
  draw: Joi.any(),
});

export default (app) => {
  const Game = mongoose.model("Game");
  const Move = mongoose.model("Move");
  const User = mongoose.model("User");

  /**
   * Create a new game
   *
   * @param {req.body.game} Type of game to be played
   * @param {req.body.color} Color of cards
   * @param {req.body.draw} Number of cards to draw
   * @return {201 with { id: ID of new game }}
   */
  app.post("/v1/game", async (req, res) => {
    if (!req.session.user)
      return res.status(401).send({ error: "unauthorized" });

    // Validate user input
    try {
      const data = await newGameSchema.validateAsync(req.body, {
        stripUnknown: true,
      });
      // Set up the new game
      let newGame = {
        owner: req.session.user._id,
        active: true,
        cards_remaining: 52,
        color: data.color,
        game: data.game,
        score: 0,
        start: Date.now(),
        winner: "",
        state: [],
      };
      switch (data.draw) {
        case "Draw 1":
          newGame.drawCount = 1;
          break;
        case "Draw 3":
          newGame.drawCount = 3;
          break;
        default:
          newGame.drawCount = 1;
      }
      // Generate a new initial game state
      newGame.state = initialState();
      newGame.initialState = newGame.state;
      let game = new Game(newGame);
      try {
        await game.save();
        const query = { $push: { games: game._id } };
        // Save game to user's document too
        await User.findByIdAndUpdate(req.session.user._id, query);
        res.status(201).send({ id: game._id });
      } catch (err) {
        console.log(`Game.create save failure: ${err}`);
        res.status(400).send({ error: "failure creating game" });
        // TODO: Much more error management needs to happen here
      }
    } catch (err) {
      console.log(err);
      const message = err.details[0].message;
      console.log(`Game.create validation failure: ${message}`);
      res.status(400).send({ error: message });
    }
  });

  /**
   * Fetch game information
   *
   * @param {req.params.id} Id of game to fetch
   * @return {200} Game information
   */
  app.get("/v1/game/:id", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).send({ error: `unknown game: ${req.params.id}` });
    try {
      let game = await Game.findById(req.params.id);
      if (!game) {
        res.status(404).send({ error: `unknown game: ${req.params.id}` });
      } else {
        const state = game.state.toJSON();
        const board = publicBoard(state);
        let results = filterGameForProfile(game);
        results.state = board;
        results.drawCount = game.drawCount;
        results.endgame = gameOutcome(state, game.drawCount);
        const isOwner = Boolean(
          req.session?.user &&
          String(game.owner) === String(req.session.user._id),
        );
        results.canPlay = Boolean(game.active && isOwner);
        Object.assign(results, historyControls(game, isOwner));
        results.start = new Date(game.start).getTime();
        results.end = game.end ? new Date(game.end).getTime() : null;
        results.cards_remaining =
          52 -
          (state.stack1.length +
            state.stack2.length +
            state.stack3.length +
            state.stack4.length);
        // Do we need to grab the moves
        if (Object.hasOwn(req.query, "moves")) {
          const moves = prepareMoveHistory(
            game,
            await Move.find({ game: req.params.id }),
          );
          const userIds = [
            ...new Set([
              String(game.owner),
              ...moves.map((move) => String(move.user)),
            ]),
          ].filter((id) => mongoose.isValidObjectId(id));
          const users = await User.find(
            { _id: { $in: userIds } },
            "username",
          ).lean();
          const usernames = new Map(
            users.map((user) => [String(user._id), user.username]),
          );
          results.owner = usernames.get(String(game.owner)) || null;
          results.moveCount = game.moves;
          results.moves = moves.map((move) => ({
            ...move,
            player: usernames.get(String(move.user)) || null,
          }));
        }
        res.status(200).send({ ...board, ...results });
      }
    } catch (err) {
      console.log(`Game.get failure: ${err}`);
      res.status(500).send({ error: "Unable to load game. Please try again." });
    }
  });

  app.get("/v1/game/:id/replay/:move", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).send({ error: "Game not found." });
    if (
      !/^(0|[1-9]\d*)$/.test(req.params.move) ||
      !Number.isSafeInteger(Number(req.params.move))
    )
      return res.status(400).send({ error: "Choose a valid move number." });
    try {
      const game = await Game.findById(req.params.id);
      if (!game) return res.status(404).send({ error: "Game not found." });
      const moves = prepareMoveHistory(
        game,
        await Move.find({ game: req.params.id }),
      );
      const number = Number(req.params.move);
      if (number > moves.length)
        return res
          .status(404)
          .send({ error: "Move not found. Refresh results and try again." });
      try {
        const state = await replayGame(game, moves, number);
        return res.send({
          state: publicBoard(state),
          move: number,
          totalMoves: moves.length,
        });
      } catch {
        return res.status(409).send({
          error:
            "This game does not have enough consistent saved history for an accurate replay.",
        });
      }
    } catch (err) {
      console.error("Game.replay failed:", err.message);
      return res
        .status(500)
        .send({ error: "Unable to load replay. Please try again." });
    }
  });

  app.put("/v1/game/:id", async (req, res) => {
    if (!req.session.user)
      return res.status(401).send({ error: "unauthorized" });
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).send({ error: "unknown game" });
    const schema = Joi.object({
      src: Joi.string()
        .valid(
          "draw",
          "discard",
          ...Array.from({ length: 7 }, (_, i) => `pile${i + 1}`),
          ...Array.from({ length: 4 }, (_, i) => `stack${i + 1}`),
        )
        .required(),
      dst: Joi.string()
        .valid(
          "draw",
          "discard",
          ...Array.from({ length: 7 }, (_, i) => `pile${i + 1}`),
          ...Array.from({ length: 4 }, (_, i) => `stack${i + 1}`),
        )
        .required(),
      // Stock cards are hidden from the client, so a draw may omit them and the
      // server takes them from the top of the stock.
      cards: Joi.array()
        .min(1)
        .max(52)
        .items(
          Joi.object({
            suit: Joi.string()
              .valid("hearts", "diamonds", "clubs", "spades")
              .required(),
            value: Joi.alternatives()
              .try(
                Joi.number().integer().min(2).max(10),
                Joi.string().valid(
                  "ace",
                  "jack",
                  "queen",
                  "king",
                  "2",
                  "3",
                  "4",
                  "5",
                  "6",
                  "7",
                  "8",
                  "9",
                  "10",
                ),
              )
              .required(),
          }),
        )
        .when("src", {
          is: "draw",
          then: Joi.optional(),
          otherwise: Joi.required(),
        }),
    });
    const { value: move, error } = schema.validate(req.body);
    if (error) return res.status(400).send({ error: error.details[0].message });
    try {
      const game = await Game.findById(req.params.id);
      if (!game) return res.status(404).send({ error: "unknown game" });
      if (String(game.owner) !== String(req.session.user._id))
        return res.status(403).send({ error: "not the game owner" });
      if (!game.active)
        return res.status(400).send({ error: "game is inactive" });
      if (move.src === "draw" && !move.cards)
        move.cards = game.state.draw
          .slice(-(game.drawCount || 1))
          .reverse()
          .map(({ suit, value }) => ({ suit, value }));
      let state;
      try {
        state = await validateMove(game.state, move, game.drawCount);
      } catch (err) {
        return res.status(400).send({ error: err.message });
      }
      // Persist state and history together in one atomic MongoDB document update.
      const entry = new Move({ ...move, user: game.owner, game: game._id });
      await entry.validate();
      const outcome = gameOutcome(state, game.drawCount);
      const completion =
        outcome === "won" ? { active: false, won: true, end: new Date() } : {};
      const updated = await Game.findOneAndUpdate(
        { ...gameVersion(game), active: true },
        {
          $set: { state, redo: [], ...completion },
          $inc: { moves: 1, revision: 1 },
          $push: { history: entry.toObject() },
        },
        { new: true, runValidators: true },
      );
      if (!updated)
        return res
          .status(409)
          .send({ error: "Game changed; reload and try again" });
      return res.send({
        state: publicBoard(updated.state),
        moves: updated.moves,
        active: updated.active ?? outcome !== "won",
        won: updated.won ?? outcome === "won",
        end: updated.end || null,
        endgame: outcome,
        canPlay: updated.active ?? outcome !== "won",
        ...historyControls(updated),
      });
    } catch (err) {
      console.error("Game.move failure:", err);
      return res.status(500).send({ error: "failure saving move" });
    }
  });

  app.post("/v1/game/:id/end", async (req, res) => {
    if (!req.session.user)
      return res.status(401).send({ error: "unauthorized" });
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).send({ error: "unknown game" });
    try {
      const game = await Game.findById(req.params.id);
      if (!game) return res.status(404).send({ error: "unknown game" });
      if (String(game.owner) !== String(req.session.user._id))
        return res.status(403).send({ error: "not the game owner" });
      if (!game.active)
        return res.send({ active: false, won: game.won, end: game.end });
      const outcome = gameOutcome(game.state, game.drawCount);
      if (outcome === "playing")
        return res.status(409).send({
          error: "A card can still reach a foundation. Keep playing.",
        });
      const updated = await Game.findOneAndUpdate(
        { ...gameVersion(game), active: true },
        {
          $set: { active: false, won: outcome === "won", end: new Date() },
          $inc: { revision: 1 },
        },
        { new: true, runValidators: true },
      );
      if (!updated)
        return res
          .status(409)
          .send({ error: "Game changed; reload and try again" });
      return res.send({
        active: updated.active,
        won: updated.won,
        end: updated.end,
      });
    } catch {
      return res
        .status(500)
        .send({ error: "Unable to end game. Please try again." });
    }
  });

  for (const direction of ["undo", "redo"]) {
    app.post(`/v1/game/:id/${direction}`, async (req, res) => {
      if (!req.session.user)
        return res.status(401).send({ error: "unauthorized" });
      if (!mongoose.isValidObjectId(req.params.id))
        return res.status(404).send({ error: "unknown game" });
      try {
        const game = await Game.findById(req.params.id);
        if (!game) return res.status(404).send({ error: "unknown game" });
        if (String(game.owner) !== String(req.session.user._id))
          return res.status(403).send({ error: "not the game owner" });
        if (direction === "undo" ? game.moves === 0 : !game.redo?.length)
          return res.status(409).send({ error: `No moves to ${direction}` });
        const moves = prepareMoveHistory(
          game,
          await Move.find({ game: game._id }),
        );
        let change;
        try {
          change = await historyChange(game, moves, direction);
        } catch {
          return res.status(409).send({
            error:
              "Saved history is incomplete. Unable to change this game safely.",
          });
        }
        const updated = await Game.findOneAndUpdate(
          gameVersion(game),
          { $set: change, $inc: { revision: 1 } },
          { new: true, runValidators: true },
        );
        if (!updated)
          return res
            .status(409)
            .send({ error: "Game changed; reload and try again" });
        res.send({
          state: publicBoard(updated.state),
          moves: updated.moves,
          active: updated.active,
          won: updated.won,
          end: updated.end,
          endgame: gameOutcome(updated.state, updated.drawCount),
          canPlay: updated.active,
          ...historyControls(updated),
        });
      } catch {
        res
          .status(500)
          .send({ error: `Unable to ${direction}. Please try again.` });
      }
    });
  }

  // Provide end-point to request shuffled deck of cards and initial state - for testing
  app.get("/v1/cards/shuffle", (req, res) => {
    res.send(shuffleCards(false));
  });
  app.get("/v1/cards/initial", (req, res) => {
    res.send(initialState());
  });
};
