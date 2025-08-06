import express from "express";
import dotenv from "dotenv";
import { resourceRouter } from "./resources/resource.router";
import { errorHandler } from "./middleware/errorHandler";

dotenv.config();

const app = express();
app.use(express.json());

// Health
app.get("/health", (_req, res) => res.json({ ok: true }));

// API v1
app.use("/api/v1/resources", resourceRouter);

// Error handler (keep last)
app.use(errorHandler);

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
