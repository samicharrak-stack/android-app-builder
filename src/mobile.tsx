import "./lib/polyfills";
import React from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { getRouter } from "./router";
import "./styles.css";
import { setupNativeShell } from "./lib/native-shell";
import { applyTheme, readStoredTheme } from "./lib/theme";

// The mobile build has no SSR shell, so restore the saved theme before first render.
applyTheme(readStoredTheme());

delete (routeTree.options as { shellComponent?: unknown }).shellComponent;
const router = getRouter();
setupNativeShell(router);
const element = document.getElementById("root");
if (!element) throw new Error("Missing mobile root");
createRoot(element).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
