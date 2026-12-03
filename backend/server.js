import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import dns from "dns";

// Fix Windows Node.js DNS resolution bug for mongodb+srv URLs
dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Route imports
import authRoutes from "./routes/auth.js";
import documentRoutes from "./routes/documents.js";
import chatRoutes from "./routes/chats.js";

import { clerkMiddleware } from "@clerk/express";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/documind";

// CORS: allow local dev, configured FRONTEND_URL(s), and Vercel / Railway deployments
const configuredOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://localhost:4173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4173",
  ...configuredOrigins
]);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, "");
    if (
      allowedOrigins.has(normalized) ||
      /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized) ||
      /^https:\/\/[a-z0-9-]+\.up\.railway\.app$/i.test(normalized)
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked origin: ${origin}`));
  },
  credentials: true
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json());
app.use(clerkMiddleware({
  clockSkewInMs: 300000 // 5 minutes clock skew tolerance for machine time discrepancies
}));

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => console.log(`MongoDB successfully connected to: ${MONGODB_URI}`))
  .catch(err => {
    console.error("MongoDB connection failure:", err.message);
    process.exit(1);
  });

// Root check endpoint
app.get("/", (req, res) => {
  res.json({
    status: "online",
    message: "PaperPulse AI MERN Backend API is active",
    database: "MongoDB"
  });
});

// Bind API Routers
app.use("/api/auth", authRoutes);
app.use("/api", documentRoutes);
app.use("/api", chatRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Server error hook:", err);
  res.status(500).json({ error: "Internal server error.", details: err.message });
});

// Vercel imports the Express app as a serverless handler.
// Keep the listener only for local / traditional Node deployments.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`PaperPulse Backend Server running on http://localhost:${PORT}`);
    console.log(`Active Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(`====================================================`);
  });
}

export default app;
