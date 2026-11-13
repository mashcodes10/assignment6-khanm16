/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import userRoutes from "./v1/user.js";
import authRoutes from "./v1/session.js";
import gameRoutes from "./v1/game.js";

export default (app) => {
  userRoutes(app);
  authRoutes(app);
  gameRoutes(app);
};
