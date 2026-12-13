import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const frontendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

test("package.json defines required Next.js scripts and dependencies", () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(frontendRoot, "package.json"), "utf8"),
  );
  assert.equal(pkg.name, "sketu-frontend");
  assert.ok(pkg.scripts.build);
  assert.ok(pkg.scripts.start);
  assert.ok(pkg.scripts.test);
  assert.ok(pkg.dependencies.next);
  assert.ok(pkg.dependencies.react);
  assert.ok(pkg.dependencies["react-dom"]);
});

test("RootLayout defines SKETU metadata", () => {
  const layoutSource = fs.readFileSync(
    path.join(frontendRoot, "src/app/layout.tsx"),
    "utf8",
  );
  assert.match(layoutSource, /title:\s*"SKETU \| Aetheria Technologies"/);
  assert.match(layoutSource, /export default function RootLayout/);
});

test("HomePage renders SKETU and Aetheria Technologies", () => {
  const pageSource = fs.readFileSync(
    path.join(frontendRoot, "src/app/page.tsx"),
    "utf8",
  );
  assert.match(pageSource, /export default function HomePage/);
  assert.match(pageSource, /<h1>SKETU<\/h1>/);
  assert.match(pageSource, /Aetheria Technologies/);
});
