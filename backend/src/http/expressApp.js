import express from "express";
import path from "path";
import fs from "fs";

export function createExpressApp({ getStatus, getConfig, staticDir }) {
  const app = express();

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/status", (_req, res) => {
    res.json(getStatus());
  });

  app.get("/config", (_req, res) => {
    res.json(getConfig());
  });

  // Serve the built frontend for "real website" access from mobile devices.
  // - Build frontend to `frontend/dist`
  // - Backend serves it at `/`
  // - SPA fallback routes to index.html
  if (staticDir) {
    app.use(express.static(staticDir));

    const indexPath = path.join(staticDir, "index.html");
    if (fs.existsSync(indexPath)) {
      app.get("*", (_req, res) => {
        res.sendFile(indexPath);
      });
    }
  }

  // If the frontend hasn't been built yet, make `/` helpful (instead of "Cannot GET /").
  app.get("/", (_req, res) => {
    res
      .status(200)
      .type("text/plain")
      .send(
        [
          "Backend is running.",
          "",
          "To view the dashboard during development, start the frontend:",
          "  cd frontend",
          "  npm run dev",
          "and open: http://localhost:5173/",
          "",
          "To serve the built frontend from the backend (mobile/real website):",
          "  cd frontend",
          "  npm run build",
          "then open: http://localhost:3001/",
          "",
          "Useful endpoints:",
          "  GET /health",
          "  GET /status",
          "  GET /config"
        ].join("\n")
      );
  });

  return app;
}

