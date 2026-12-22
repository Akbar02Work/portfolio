#!/usr/bin/env node
/** Keep the two dev servers alive; stop only processes owned by this supervisor. */
import { spawn } from "node:child_process";
import { createConnection, createServer } from "node:net";
import { lstatSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pidFile = path.join(root, ".dev-portfolios.pid"), socketPath = path.join(root, ".dev-portfolios.sock"), logFile = path.join(root, ".dev-portfolios.log");
const sites = [
  { name: "business", cwd: root, port: 1618, url: "http://127.0.0.1:1618/" },
  { name: "signal-lab", cwd: path.join(root, "signal-lab"), port: 2618, url: "https://127.0.0.1:2618/" },
];
const children = new Map(), restartTimers = new Set();
let shuttingDown = false, ownsPidFile = false;

const log = (msg) => {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  process.stdout.write(line);
  try { writeFileSync(logFile, line, { flag: "a" }); } catch { /* Optional log. */ }
};

const contactSupervisor = (command) => new Promise((resolve, reject) => {
  const socket = createConnection(socketPath);
  socket.setTimeout(1000, () => socket.destroy(new Error("Supervisor did not respond")));
  socket.on("connect", () => socket.end(command));
  socket.on("data", () => resolve(true));
  socket.on("end", () => resolve(true));
  socket.on("error", (err) => (err.code === "ENOENT" || err.code === "ECONNREFUSED" ? resolve(false) : reject(err)));
});

const killOwnedChild = (child) => {
  if (!child.pid) return;
  try { process.kill(-child.pid, "SIGTERM"); }
  catch (err) { if (err.code !== "ESRCH") log(`Could not stop owned child: ${err.message}`); }
};

const control = createServer((socket) => {
  socket.setEncoding("utf8");
  let command = "";
  socket.on("data", (c) => { command += c; });
  socket.on("end", () => { socket.end("ok"); if (command === "stop") shutdown("stop command"); });
});

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true; log(`shutdown (${signal})`);
  restartTimers.forEach(clearTimeout); children.forEach(killOwnedChild);
  if (control.listening) control.close();
  if (ownsPidFile) { try { unlinkSync(pidFile); } catch { /* Already removed. */ } }
}

const startSite = (site) => {
  if (shuttingDown) return;
  const vite = path.join(site.cwd, "node_modules", ".bin", "vite");
  const child = spawn(process.execPath, [vite, "--port", String(site.port), "--strictPort"], {
    cwd: site.cwd, env: { ...process.env, FORCE_COLOR: "1" }, detached: true, stdio: ["ignore", "pipe", "pipe"],
  });
  children.set(site.name, child);
  log(`${site.name}: spawned pid=${child.pid} → ${site.url}`);
  const prefix = (chunk) => { for (const l of chunk.toString().split(/\r?\n/)) if (l.trim()) log(`${site.name}| ${l}`); };
  child.stdout.on("data", prefix); child.stderr.on("data", prefix);
  child.on("error", (err) => { log(`${site.name}: ${err.message}`); process.exitCode = 1; shutdown("spawn failed"); });
  child.on("exit", (code, signal) => {
    killOwnedChild(child); children.delete(site.name);
    if (shuttingDown) return;
    log(`${site.name}: exited code=${code} signal=${signal} — restart in 1200ms`);
    const timer = setTimeout(() => { restartTimers.delete(timer); startSite(site); }, 1200);
    restartTimers.add(timer);
  });
};

const probePort = async (port) => {
  for (const host of ["127.0.0.1", "::1", "0.0.0.0", "::"]) {
    await new Promise((resolve, reject) => {
      const probe = createServer();
      probe.once("error", (err) => host.includes(":") && ["EAFNOSUPPORT", "EADDRNOTAVAIL"].includes(err.code) ? resolve() : reject(new Error(`Port ${port} is occupied; its process was left running.`)));
      probe.listen({ port, host, ipv6Only: host === "::" }, () => probe.close(resolve));
    });
  }
};

try {
  if (process.argv.includes("--stop")) {
    console.log((await contactSupervisor("stop")) ? "Stopped this checkout's supervisor." : "No managed supervisor is running.");
  } else {
    if (await contactSupervisor("ping")) throw new Error("This checkout already has a running supervisor.");
    try { if (lstatSync(socketPath).isSocket()) unlinkSync(socketPath); } catch (err) { if (err.code !== "ENOENT") throw err; }
    await new Promise((resolve, reject) => { control.once("error", reject); control.listen(socketPath, resolve); });
    for (const site of sites) await probePort(site.port);
    writeFileSync(pidFile, String(process.pid)); ownsPidFile = true;
    for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => shutdown(sig));
    sites.forEach(startSite);
  }
} catch (err) { console.error(err.message); process.exitCode = 1; shutdown("startup failed"); }
