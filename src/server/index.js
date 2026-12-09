/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import path from "node:path";
import express from "express";
import bodyParser from "body-parser";
import logger from "morgan";
import session from "express-session";
import mongoose from "mongoose";
import envConfig from "simple-env-config";
import { RedisStore } from "connect-redis";
import { createClient } from "redis";

import routes from "./api/index.js";
import Game from "./models/game.js";
import Move from "./models/move.js";
import User from "./models/user.js";
import url from "url";

const __dirname = url.fileURLToPath(new URL(".", import.meta.url));
const env = process.env.NODE_ENV ? process.env.NODE_ENV : "dev";

const setupServer = async () => {
  // Get the app config
  const conf = await envConfig("./config/config.json", env);
  const port = process.env.PORT ? process.env.PORT : conf.port;
  const production = env === "production";
  const secret =
    process.env.SESSION_SECRET || (!production && "local-development-only");
  if (!secret) throw new Error("SESSION_SECRET is required in production");
  if (production && !process.env.REDIS_URL)
    throw new Error("REDIS_URL is required in production");
  let store;
  if (process.env.REDIS_URL) {
    const client = createClient({ url: process.env.REDIS_URL });
    client.on("error", (err) =>
      console.error("Session store error:", err.message),
    );
    await client.connect();
    store = new RedisStore({ client, prefix: "solitaire:" });
  }

  // Setup our Express pipeline
  let app = express();
  app.disable("x-powered-by");
  if (production) app.set("trust proxy", 1);
  app.use(
    logger("dev", { skip: (req) => req.path.startsWith("/v1/auth/github") }),
  );
  app.use(express.static(path.join(__dirname, "../../public")));
  // Setup pipeline session support
  app.store = session({
    name: "session",
    secret,
    store,
    resave: false,
    saveUninitialized: false,
    cookie: {
      path: "/",
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  });
  app.use(app.store);
  // Finish with the body parser
  app.use(bodyParser.urlencoded({ extended: true }));
  app.use(bodyParser.json());

  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || conf.mongodb);
    mongoose.connection.on("disconnected", () => {
      console.log("MongoDB disconnected");
    });
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  }

  // Import our Data Models
  app.models = {
    Game,
    Move,
    User,
  };

  // Import our routes
  routes(app);
  app.get("/healthz", (req, res) => {
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      status: mongoose.connection.readyState === 1 ? "ok" : "unavailable",
    });
  });

  // No matter what the client asks for, serve the SPA base HTML
  const indexFile = path.resolve(__dirname, "../../public/index.html");
  app.get("/*path", (req, res) => {
    res.sendFile(indexFile);
  });

  // Run the server itself
  let server;
  server = app.listen(port, () => {
    console.log(`Solitaire ${env} listening on: ${server.address().port}`);
  });
};

/**********************************************************************************************************/

// Run the server
setupServer().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});
