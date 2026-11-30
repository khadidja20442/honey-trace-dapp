import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { PinataSDK } from "pinata";

// Load the .env file next to this server file.
dotenv.config({
  path: fileURLToPath(new URL(".env", import.meta.url)),
});

const jwt = process.env.PINATA_JWT?.trim();
const port = Number(process.env.PORT || 8787);
const host = "127.0.0.1";

if (!jwt) {
  console.error("Missing PINATA_JWT in ipfs-server/.env");
  process.exit(1);
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("PORT must be an integer between 1 and 65535.");
  process.exit(1);
}

const pinata = new PinataSDK({
  pinataJwt: jwt,
});

const policies = {
  "batch-image": {
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
    maxFileSize: 5_000_000,
  },

  "analysis-certificate": {
    mimeTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFileSize: 10_000_000,
  },
};

const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  process.env.FRONTEND_ORIGIN,
].filter(Boolean));

const app = express();

app.disable("x-powered-by");

// Reject requests from unexpected browser origins.
app.use((req, res, next) => {
  const origin = req.get("Origin");

  if (origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({
      error: "Frontend origin is not allowed.",
    });
  }

  next();
});

app.use(cors({
  origin: [...allowedOrigins],
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"],
}));

app.use(express.json({ limit: "10kb" }));

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Checks that the local server is running.
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "honeytrace-ipfs",
  });
});

// Issues a temporary public-IPFS upload URL.
app.post("/api/ipfs/upload-url", async (req, res) => {
  const kind = req.body?.kind;

  if (
    typeof kind !== "string" ||
    !Object.hasOwn(policies, kind)
  ) {
    return res.status(400).json({
      error: "Invalid attachment kind.",
      allowedKinds: Object.keys(policies),
    });
  }

  const policy = policies[kind];
  const expiresIn = 500;

  try {
    const url = await pinata.upload.public.createSignedURL({
      expires: expiresIn,
      mimeTypes: policy.mimeTypes,
      maxFileSize: policy.maxFileSize,
    });

    return res.json({
      url,
      kind,
      expiresIn,
      maxFileSize: policy.maxFileSize,
      mimeTypes: policy.mimeTypes,
    });
  } catch {
    console.error("Failed to create a Pinata upload URL.");

    return res.status(502).json({
      error: "Could not create an upload URL. Check the server configuration and try again.",
    });
  }
});

// Return JSON for malformed request bodies and other errors.
app.use((error, req, res, next) => {
  const status = error.status === 400 || error.status === 413
    ? error.status
    : 500;

  res.status(status).json({
    error: status === 400
      ? "Invalid JSON request body."
      : status === 413
        ? "Request body is too large."
        : "Unexpected server error.",
  });
});

app.listen(port, host, () => {
  console.log(
    `HoneyTrace IPFS server: http://${host}:${port}`
  );
});