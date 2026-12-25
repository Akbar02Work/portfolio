// Run from a clean, trusted, built checkout linked to the Vercel project.
// No deployment, promotion or GitHub status writes. See docs/audits/creative-lab.md.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { JSDOM } from "jsdom";

const exec = promisify(execFile);
const repo = "Akbar02Work/portfolio";
const origin = "https://www.akbar02work.com";
async function run(command, ...args) {
  // Avoid echoing CLI output, deployment bodies or headers into logs on failure.
  try {
    return (await exec(command, args, { timeout: 45_000, maxBuffer: 2 * 1024 * 1024 })).stdout;
  } catch (error) {
    const operation = args[0] === "curl" ? `curl ${args[1]}` : args[0];
    throw Error(`${command} ${operation} failed (${error.killed ? "timeout" : error.code})`);
  }
}
const vercel = async (path) => JSON.parse(await run("vercel", "api", path));
const github = async (path) => JSON.parse(await run("gh", "api", `repos/${repo}/${path}`));

export function verifyIdentity(deployment, { id, sha, projectId, mode }) {
  assert.equal(deployment.id, id);
  assert.equal(deployment.projectId, projectId);
  assert.equal(deployment.name, "portfolio");
  assert.match(deployment.url, /^portfolio-[a-z0-9-]+\.vercel\.app$/);
  assert.equal(deployment.target, mode === "production" ? "production" : null);
  assert.equal(deployment.gitSource?.type, "github");
  assert.equal(deployment.gitSource.sha, sha);
  assert.equal(`${deployment.meta.githubCommitOrg}/${deployment.meta.githubCommitRepo}`, repo);
  assert.equal(deployment.meta.githubCommitSha, sha);
  if (mode === "production") {
    assert.equal(deployment.gitSource.ref, "main");
    assert.notEqual(deployment.readySubstate, "PROMOTED", "Candidate has already been promoted");
  }
}

// A successful run belongs to one commit. A content check belongs to one
// deployment. Even a rebuild of that commit must get a fresh content check.
export function verifyRelease({ id, sha }, { project, latest, main, workflow, check }) {
  assert.equal(project.autoAssignCustomDomains, false, "Use a staged production deployment");
  assert.notEqual(project.targets?.production?.id, id, "Candidate already serves production");
  assert.equal(latest?.uid, id, "A different deployment is newer");
  assert.equal(latest.readyState, "READY");
  assert.equal(main?.commit?.sha, sha, "main has moved");
  assert.equal(workflow?.event, "push");
  assert.equal(workflow.head_branch, "main");
  assert.equal(workflow.head_sha, sha);
  assert.equal(workflow.status, "completed");
  assert.equal(workflow.conclusion, "success");
  assert.equal(check?.name, "portfolio-ci");
  assert.equal(check.head_sha, sha);
  assert.equal(check.status, "completed");
  assert.equal(check.conclusion, "success");
}

export function creativeFiles() {
  const files = new Map();
  for (const slug of ["", "voicenotes", "lumingo"]) {
    for (const lang of ["ru", "en"]) {
      const suffix = lang === "en" ? (slug ? "/en" : "en") : "";
      const path = "/creative/" + slug + suffix;
      const name = lang === "ru" ? slug || "index" : slug ? slug + ".en" : "en";
      const html = readFileSync(`dist/creative/${name}.html`, "utf8");
      files.set(path, html);
      const { document } = new JSDOM(html, { url: origin + path }).window;
      assert.equal(document.documentElement.lang, lang);
      assert.ok(document.title && document.querySelector('meta[name="description"]')?.content);
      assert.equal(document.querySelector('link[rel="canonical"]')?.href, origin + path);
      assert.equal(document.querySelector('meta[property="og:url"]')?.content, origin + path);
      assert.ok(document.querySelector("script[type=module][src]") && document.querySelector("link[rel=stylesheet]"));
      for (const el of document.querySelectorAll("script[src], link[rel=stylesheet], link[rel=modulepreload]")) {
        const url = new URL(el.src || el.href);
        assert.equal(url.origin, origin);
        assert.match(url.pathname, /^\/assets\/creative-[0-9a-f]{10}\/(?:css|js|door)\/[\w.-]+\.(?:js|css)$/);
        files.set(url.pathname, readFileSync("dist" + url.pathname, "utf8"));
      }
    }
  }
  return files;
}

const marker = "\n__candidate_status__";
export function verifyResponse(path, expected, response) {
  const split = response.lastIndexOf(marker);
  assert.ok(split >= 0, `Missing HTTP status for ${path}`);
  const mime = path.endsWith(".js") ? /^(text|application)\/javascript$/ : path.endsWith(".css") ? /^text\/css$/ : /^text\/html$/;
  const [status, type] = response.slice(split + marker.length).trim().split(/[ ;]/);
  assert.equal(status, "200", path);
  assert.match(type, mime, path);
  assert.ok(expected.length && response.slice(0, split) === expected, `Content mismatch for ${path}`);
}

async function verify(mode, id) {
  assert.ok(["preview", "production"].includes(mode) && /^dpl_[a-zA-Z0-9]+$/.test(id), "Expected preview|production dpl_…");
  const { projectId } = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
  assert.match(projectId, /^prj_[a-zA-Z0-9]+$/);
  assert.equal(await run("git", "status", "--porcelain"), "", "Use a clean checkout");
  const sha = (await run("git", "rev-parse", "HEAD")).trim();
  const candidate = { id, sha, projectId, mode };
  const read = async () => {
    const deployment = await vercel("/v13/deployments/" + id);
    verifyIdentity(deployment, candidate);
    return deployment;
  };
  const deadline = Date.now() + 180_000;
  let deployment = await read();
  while (["QUEUED", "INITIALIZING", "BUILDING"].includes(deployment.readyState) && Date.now() < deadline) {
    await wait(5000);
    deployment = await read();
  }
  assert.equal(deployment.readyState, "READY", "Deployment failed or timed out");
  const entries = [...creativeFiles()];
  for (const [path, expected] of entries) {
    const response = await run("vercel", "curl", path, "--deployment", id, "--",
      "--silent", "--max-time", "25", "--write-out", marker + "%{http_code} %{content_type}");
    verifyResponse(path, expected, response);
    console.error(`OK ${path}`);
  }
  assert.equal((await read()).readyState, "READY");
  if (mode === "production") {
    const runs = await github(`actions/workflows/ci.yml/runs?event=push&head_sha=${sha}&branch=main&per_page=1`);
    const workflow = runs.workflow_runs[0];
    assert.ok(workflow, "No push CI for this SHA");
    const { jobs } = await github(`actions/runs/${workflow.id}/jobs`);
    const check = jobs.find((job) => job.name === "portfolio-ci");
    const project = await vercel("/v9/projects/" + projectId);
    const latest = await vercel(`/v6/deployments?projectId=${projectId}&target=production&limit=1`);
    const main = await github("branches/main");
    verifyRelease(candidate, { project, latest: latest.deployments[0], main, workflow, check });
  }
  console.log(JSON.stringify({ ...candidate, url: deployment.url, checked: entries.length, at: new Date().toISOString() }));
}

if (import.meta.main) await verify(...process.argv.slice(2));
