/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import Joi from "joi";
import { filterGameForProfile } from "../../solitare.js";
import { validPassword } from "../../../shared/index.js";
import mongoose from "mongoose";

// Schema for user info validation
const newUserSchema = Joi.object({
  username: Joi.string().lowercase().alphanum().min(4).max(16).required(),
  primary_email: Joi.string().lowercase().email().required(),
  first_name: Joi.string().allow(""),
  last_name: Joi.string().allow(""),
  city: Joi.string().default(""),
  password: Joi.string().min(8).required(),
});

const userUpdateSchema = Joi.object({
  first_name: Joi.string()
    .trim()
    .max(100)
    .pattern(/^[^<>]*$/)
    .allow(""),
  last_name: Joi.string()
    .trim()
    .max(100)
    .pattern(/^[^<>]*$/)
    .allow(""),
  city: Joi.string()
    .trim()
    .max(100)
    .pattern(/^[^<>]*$/)
    .allow(""),
});

export default (app) => {
  const User = mongoose.model("User");

  /**
   * Create a new user
   *
   * @param {req.body.username} Display name of the new user
   * @param {req.body.first_name} First name of the user - optional
   * @param {req.body.last_name} Last name of the user - optional
   * @param {req.body.city} City user lives in - optional
   * @param {req.body.primary_email} Email address of the user
   * @param {req.body.password} Password for the user
   * @return {201, {username,primary_email}} Return username and others
   */
  app.post("/v1/user", async (req, res) => {
    // Validate user input
    let data;
    try {
      data = await newUserSchema.validateAsync(req.body, {
        stripUnknown: true,
      });
      // Deeper password validation
      const pwdErr = validPassword(data.password);
      if (pwdErr) {
        console.log(`User.create password validation failure: ${pwdErr.error}`);
        return res.status(400).send(pwdErr);
      }
    } catch (err) {
      const message = err.details[0].message;
      console.log(`User.create validation failure: ${message}`);
      return res.status(400).send({ error: message });
    }

    try {
      // Try to create the user
      let user = new User(data);
      await user.save();
      // Send the happy response back
      res.status(201).send({
        username: data.username,
        primary_email: data.primary_email,
      });
    } catch (err) {
      // Error if username is already in use
      if (err.code === 11000) {
        if (err.message.indexOf("username_1") !== -1)
          res.status(400).send({ error: "username already in use" });
        if (err.message.indexOf("primary_email_1") !== -1)
          res.status(400).send({ error: "email address already in use" });
      }
      // Something else in the username failed
      else res.status(400).send({ error: "invalid username" });
    }
  });

  /**
   * See if user exists
   *
   * @param {req.params.username} Username of the user to query for
   * @return {200 || 404}
   */
  app.head("/v1/user/:username", async (req, res) => {
    let user = await User.findOne({
      username: req.params.username.toLowerCase(),
    });
    if (!user)
      res.status(404).send({ error: `unknown user: ${req.params.username}` });
    else res.status(200).end();
  });

  /**
   * Fetch user information
   *
   * @param {req.params.username} Username of the user to query for
   * @return {200, {username, primary_email, first_name, last_name, city, games[...]}}
   */
  app.get("/v1/user/:username", async (req, res) => {
    res.set("Cache-Control", "no-store");
    let user = await User.findOne({
      username: req.params.username.toLowerCase(),
    })
      .populate("games")
      .exec();

    if (!user)
      res.status(404).send({ error: `unknown user: ${req.params.username}` });
    else {
      // Filter games data for only profile related info
      const filteredGames = user.games.map((game) =>
        filterGameForProfile(game),
      );
      res.status(200).send({
        username: user.username,
        primary_email: user.primary_email,
        first_name: user.first_name,
        last_name: user.last_name,
        city: user.city,
        games: filteredGames,
      });
    }
  });

  /**
   * Update a user's profile information
   *
   * @param {req.body.first_name} First name of the user - optional
   * @param {req.body.last_name} Last name of the user - optional
   * @param {req.body.city} City user lives in - optional
   * @return {204, no body content} Return status only
   */
  app.put("/v1/user", async (req, res) => {
    if (!req.session.user)
      return res.status(401).send({ error: "unauthorized" });

    try {
      const data = await userUpdateSchema.validateAsync(req.body, {
        stripUnknown: true,
      });
      // If no data, return 204
      if (!data) return res.status(204).end();

      const query = { username: req.session.user.username };
      try {
        const user = await User.findOneAndUpdate(
          query,
          { $set: data },
          { returnDocument: "after", runValidators: true },
        );
        if (!user) return res.status(404).send({ error: "user not found" });
        req.session.user = user;
        res.status(204).end();
      } catch (err) {
        console.error("User.update failed:", err.message);
        res
          .status(500)
          .send({ error: "Unable to save profile. Please try again." });
      }
    } catch (err) {
      const message = err.details[0].message;
      console.log(`User.update validation failure: ${message}`);
      res.status(400).send({ error: message });
    }
  });
};
