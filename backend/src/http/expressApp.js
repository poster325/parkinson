import express from "express";
import path from "path";
import fs from "fs";

export function createExpressApp({ getStatus, getConfig, staticDir, serveFrontend = false }) {
  const app = express();
  const indexPath = staticDir ? path.join(staticDir, "index.html") : null;
  const hasBuiltFrontend = Boolean(indexPath && fs.existsSync(indexPath));

  if (serveFrontend && staticDir && hasBuiltFrontend) {
    app.use(express.static(staticDir));
  }

  // Keep the backend root as a plain status/help page during development.
  // The dashboard runs from the frontend dev server at http://localhost:5173/.
  app.get("/", (_req, res) => {
    if (serveFrontend && hasBuiltFrontend) {
      res.sendFile(indexPath);
      return;
    }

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
          "Built dashboard, when available:",
          "  http://localhost:3001/app/",
          "",
          "Useful endpoints:",
          "  GET /health",
          "  GET /status",
          "  GET /config"
        ].join("\n")
      );
  });

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/status", (_req, res) => {
    res.json(getStatus());
  });

  app.get("/config", (_req, res) => {
    res.json(getConfig());
  });

  // Serve the built frontend under /app for "real website" access from mobile devices.
  // - Build frontend to `frontend/dist`
  // - Backend serves it at `/app/`
  // - SPA fallback routes to index.html
  if (staticDir) {
    app.use("/app", express.static(staticDir));

    if (hasBuiltFrontend) {
      app.get("/app/*", (_req, res) => {
        res.sendFile(indexPath);
      });
    }
  }

  if (serveFrontend && hasBuiltFrontend) {
    app.get("*", (_req, res) => {
      res.sendFile(indexPath);
    });
  }

  return app;
}
