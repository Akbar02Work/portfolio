import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const allTypeOnly = (bindings) =>
  bindings?.elements?.length > 0 && bindings.elements.every((item) => item.isTypeOnly);

export function extractRuntimeSpecifiers(source, filename = "source.ts") {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest);
  const specs = [];

  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      if (clause?.isTypeOnly || (!clause?.name && allTypeOnly(clause?.namedBindings))) return;
      if (ts.isStringLiteral(node.moduleSpecifier)) specs.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node)) {
      if (node.isTypeOnly || allTypeOnly(node.exportClause)) return;
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) specs.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const specifier = node.arguments[0];
      if (specifier && ts.isStringLiteralLike(specifier)) specs.push(specifier.text);
    }
    ts.forEachChild(node, visit);
  }

  visit(file);
  return specs;
}

export const canonicalizeCycle = (nodes) => {
  if (!nodes.length) return "";
  let best = nodes.join("->");
  for (let i = 1; i < nodes.length; i++) {
    const rot = [...nodes.slice(i), ...nodes.slice(0, i)].join("->");
    if (rot < best) best = rot;
  }
  return best;
};

/** Enumerate all elementary directed cycles via Tarjan SCC + Johnson-bounded DFS. */
export function findCycles(graph, formatNode = (n) => n) {
  let index = 0;
  const indices = new Map(), lowlink = new Map(), onStack = new Set(), stack = [], sccs = [];
  const strongConnect = (v) => {
    indices.set(v, index); lowlink.set(v, index++); stack.push(v); onStack.add(v);
    for (const w of graph.get(v) ?? []) {
      if (!indices.has(w)) { strongConnect(w); lowlink.set(v, Math.min(lowlink.get(v), lowlink.get(w))); }
      else if (onStack.has(w)) lowlink.set(v, Math.min(lowlink.get(v), indices.get(w)));
    }
    if (lowlink.get(v) === indices.get(v)) {
      const scc = []; let w;
      do { w = stack.pop(); onStack.delete(w); scc.push(w); } while (w !== v);
      if (scc.length > 1 || graph.get(v)?.has(v)) sccs.push(scc);
    }
  };
  for (const n of graph.keys()) if (!indices.has(n)) strongConnect(n);

  const cycles = new Map();
  for (const scc of sccs) {
    const members = new Set(scc), ordered = [...scc].sort();
    for (let s = 0; s < ordered.length; s++) {
      const start = ordered[s], allowed = new Set(ordered.slice(s)), pathStack = [start], inPath = new Set([start]);
      const dfs = (u) => {
        for (const v of graph.get(u) ?? []) {
          if (!members.has(v) || !allowed.has(v)) continue;
          if (v === start) {
            const sig = canonicalizeCycle(pathStack.map(formatNode));
            if (!cycles.has(sig)) cycles.set(sig, `${sig.split("->").join(" -> ")} -> ${sig.split("->")[0]}`);
          } else if (!inPath.has(v)) {
            inPath.add(v); pathStack.push(v); dfs(v); pathStack.pop(); inPath.delete(v);
          }
        }
      };
      dfs(start);
    }
  }
  return [...cycles.values()].sort();
}

export function checkProjectCycles(projectArg = "tsconfig.app.json", cwd = process.cwd()) {
  const configPath = path.resolve(cwd, projectArg);
  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
  const { options, fileNames, errors } = ts.parseJsonConfigFileContent(config, ts.sys, path.dirname(configPath));
  if (errors.length) throw new Error(ts.flattenDiagnosticMessageText(errors[0].messageText, "\n"));

  const files = new Set(fileNames.filter((file) => !/\.d\.[cm]?ts$/.test(file)));
  // These native browser modules are outside the TypeScript application.
  for (const dir of ["public/creative/js", "public/door"]) {
    for (const file of ts.sys.readDirectory(path.resolve(cwd, dir), [".js"])) files.add(file);
  }
  const cache = ts.createModuleResolutionCache(cwd, ts.createGetCanonicalFileName(ts.sys.useCaseSensitiveFileNames), options);
  const graph = new Map();
  for (const file of files) {
    const deps = new Set();
    for (const spec of extractRuntimeSpecifiers(fs.readFileSync(file, "utf8"), file)) {
      const { resolvedModule } = ts.resolveModuleName(spec, file, options, ts.sys, cache);
      if (resolvedModule && files.has(resolvedModule.resolvedFileName)) deps.add(resolvedModule.resolvedFileName);
    }
    graph.set(file, deps);
  }
  return findCycles(graph, (f) => path.relative(cwd, f).split(path.sep).join("/"));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const cycles = checkProjectCycles(process.argv[2] || "tsconfig.app.json");
    if (cycles.length) { console.error("Import cycles detected:"); cycles.forEach((c, i) => console.error(`${i + 1}) ${c}`)); process.exit(1); }
    console.log("No import cycles found.");
  } catch (err) { console.error(err instanceof Error ? err.message : String(err)); process.exit(1); }
}
