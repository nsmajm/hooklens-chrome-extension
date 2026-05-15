#!/usr/bin/env node
// Local update server — uses only Node.js built-ins, no npm install needed.
// Start: node native-host/update-server.js
// Or:    native-host/start.sh

const http = require("http");
const { spawn } = require("child_process");
const path = require("path");

const PORT = 7777;
const PROJECT_DIR = path.resolve(__dirname, "..");
const UPDATE_SCRIPT = path.join(PROJECT_DIR, "update.sh");

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { ...CORS, "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, project: PROJECT_DIR }));
    return;
  }

  if (req.method === "POST" && req.url === "/update") {
    res.writeHead(200, {
      ...CORS,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    });

    const emit = (msg) => res.write(`data: ${JSON.stringify(msg)}\n\n`);

    const proc = spawn("bash", [UPDATE_SCRIPT], {
      cwd: PROJECT_DIR,
      env: { ...process.env, FORCE_COLOR: "0" },
    });

    proc.stdout.on("data", (chunk) => {
      chunk.toString().split("\n").forEach((line) => {
        if (line) emit({ output: line });
      });
    });

    proc.stderr.on("data", (chunk) => {
      chunk.toString().split("\n").forEach((line) => {
        if (line) emit({ output: line });
      });
    });

    proc.on("close", (code) => {
      emit({ done: true, exitCode: code ?? 1 });
      res.end();
    });

    proc.on("error", (err) => {
      emit({ output: `Error: ${err.message}`, done: true, exitCode: 1 });
      res.end();
    });

    req.on("close", () => proc.kill());
    return;
  }

  res.writeHead(404, CORS);
  res.end();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`✓ Update server running on http://localhost:${PORT}`);
  console.log(`  Project: ${PROJECT_DIR}`);
  console.log("  Press Ctrl+C to stop.");
});
