import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const frontendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

test("package.json defines Vite + React scripts and dependencies", () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(frontendRoot, "package.json"), "utf8"),
  );
  assert.equal(pkg.name, "sketu");
  assert.ok(pkg.scripts.dev);
  assert.ok(pkg.scripts.build);
  assert.ok(pkg.scripts.test);
  assert.ok(pkg.dependencies.react);
  assert.ok(pkg.dependencies["react-dom"]);
  assert.ok(pkg.devDependencies.vite);
});

test("index.html mounts #root and loads /src/main.jsx", () => {
  const html = fs.readFileSync(path.join(frontendRoot, "index.html"), "utf8");
  assert.match(html, /<title>Sketu/);
  assert.match(html, /<div id="root"><\/div>/);
  assert.match(html, /src="\/src\/main\.jsx"/);
});

test("src/Pages.jsx exports Network, Messaging, Alerts, Profile, and ApplyModal", () => {
  const pages = fs.readFileSync(
    path.join(frontendRoot, "src/Pages.jsx"),
    "utf8",
  );
  assert.match(pages, /export function Network/);
  assert.match(pages, /export function Messaging/);
  assert.match(pages, /export function Alerts/);
  assert.match(pages, /export function Profile/);
  assert.match(pages, /export function ApplyModal/);
});
