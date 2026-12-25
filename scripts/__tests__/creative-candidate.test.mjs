import assert from "node:assert/strict";
import { test } from "node:test";
import { creativeFiles, verifyIdentity, verifyRelease, verifyResponse } from "../verify-creative-candidate.mjs";

const candidate = { id: "dpl_one", sha: "abc", projectId: "prj_one", mode: "production" };
const deployment = {
  id: candidate.id, name: "portfolio", projectId: candidate.projectId, target: "production",
  url: "portfolio-candidate.vercel.app", gitSource: { type: "github", ref: "main", sha: "abc" },
  meta: { githubCommitOrg: "Akbar02Work", githubCommitRepo: "portfolio", githubCommitSha: "abc" },
};
const evidence = {
  project: { autoAssignCustomDomains: false, targets: { production: { id: "dpl_old" } } },
  latest: { uid: candidate.id, readyState: "READY" }, main: { commit: { sha: "abc" } },
  workflow: { head_sha: "abc", head_branch: "main", event: "push", status: "completed", conclusion: "success" },
  check: { name: "portfolio-ci", head_sha: "abc", status: "completed", conclusion: "success" },
};

test("a candidate must belong to this project, environment and exact source", () => {
  verifyIdentity(deployment, candidate);
  for (const change of [{ id: "dpl_two" }, { projectId: "prj_two" }, { target: null }, { readySubstate: "PROMOTED" }, { gitSource: { ...deployment.gitSource, ref: "other" } }]) {
    assert.throws(() => verifyIdentity({ ...deployment, ...change }, candidate));
  }
});

test("missing, stale and unsuccessful checks cannot qualify a release", () => {
  verifyRelease(candidate, evidence);
  for (const conclusion of [null, "failure", "cancelled", "skipped", "timed_out"]) {
    assert.throws(() => verifyRelease(candidate, { ...evidence, check: { ...evidence.check, conclusion } }));
  }
  for (const change of [
    { check: undefined }, { project: { autoAssignCustomDomains: true } },
    { check: { ...evidence.check, head_sha: "old" } }, { workflow: { ...evidence.workflow, event: "pull_request" } },
    { main: { commit: { sha: "new" } } }, { latest: { uid: "dpl_rebuilt", readyState: "READY" } },
  ]) assert.throws(() => verifyRelease(candidate, { ...evidence, ...change }));
});

test("a later candidate wins even when the older check finishes last", () => {
  const next = { ...candidate, id: "dpl_next", sha: "def" };
  const newer = {
    ...evidence, latest: { uid: next.id, readyState: "READY" }, main: { commit: { sha: next.sha } },
    workflow: { ...evidence.workflow, head_sha: next.sha }, check: { ...evidence.check, head_sha: next.sha },
  };
  verifyRelease(next, newer);
  assert.throws(() => verifyRelease(candidate, newer));
  assert.throws(() => verifyRelease(candidate, { ...evidence, latest: newer.latest }));
  assert.throws(() => verifyRelease(next, { ...newer, workflow: { ...newer.workflow, status: "in_progress" } }));
});

test("six built pages and their scripts and styles must match, even on HTTP 200", () => {
  const files = creativeFiles();
  assert.equal([...files.keys()].filter((p) => !/\.(css|js)$/.test(p)).length, 6);
  for (const name of ["js/core.js", "door/door.css"]) {
    assert.ok([...files.keys()].some((path) => /^\/assets\/creative-[0-9a-f]{10}\//.test(path) && path.endsWith(name)), name);
  }
  const path = "/creative/lumingo/en", html = files.get(path);
  const status = "\n__candidate_status__";
  verifyResponse(path, html, html + status + "200 text/html; charset=utf-8");
  for (const bad of [html + status + "302 text/html", "Sign in" + status + "200 text/html", html + status + "200 text/plain"]) {
    assert.throws(() => verifyResponse(path, html, bad));
  }
});
