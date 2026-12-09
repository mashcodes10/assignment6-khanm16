/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import path from "node:path";
import url from "url";

const __dirname = url.fileURLToPath(new URL(".", import.meta.url));

export default {
  context: path.join(__dirname, "/src/client"),
  entry: "./main.js",
  mode: process.env.NODE_ENV === "production" ? "production" : "development",
  devtool: process.env.NODE_ENV === "production" ? false : "eval-source-map",
  output: {
    filename: "[name].js",
    path: path.resolve(__dirname, "public"),
  },
  resolve: {
    alias: {
      react$: "preact/compat",
      "react-dom/client$": "preact/compat/client",
      "react-dom$": "preact/compat",
      "react/jsx-runtime$": "preact/jsx-runtime",
      "react/jsx-dev-runtime$": "preact/jsx-dev-runtime",
    },
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: "babel-loader",
      },
      {
        test: /\.css$/i,
        include: path.resolve(__dirname, "src"),
        use: ["style-loader", "css-loader"],
      },
    ],
  },
};
