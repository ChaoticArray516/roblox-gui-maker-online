import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "private", "templates", "job-horror-shift-monitor");

async function readAsset(name: string) {
  return readFile(path.join(DIR, name), "utf8");
}

test("T08 client.luau implements the five SEO UI contracts and Roblox hygiene", async () => {
  const code = await readAsset("client.luau");

  assert.match(code, /"complete"/);
  assert.match(code, /"skipped"/);

  assert.match(code, /HOLD_DURATION\s*=\s*1\.2/);
  assert.match(code, /COOLDOWN_DURATION/);
  assert.match(code, /UNDO_WINDOW/);

  assert.match(code, /"entering"/);
  assert.match(code, /"running"/);
  assert.match(code, /"ended"/);

  assert.match(code, /GetAttribute\("Grade"\)/);
  assert.match(code, /GetAttributeChangedSignal\("Grade"\)/);

  assert.match(code, /collapsed/);
  assert.match(code, /UDim2\.new\(/);
  assert.match(code, /ResetOnSpawn\s*=\s*false/);
  assert.match(code, /ScreenInsets\s*=\s*Enum\.ScreenInsets\.CoreUISafeInsets/);
  assert.match(code, /anomalyFlagged\s*=\s*true/);
  assert.match(code, /anomalyFlagged\s*=\s*false/);
  assert.match(code, /FLAGGED/);
  assert.match(code, /0\.82/);
  assert.match(code, /\.Activated:Connect/);
  assert.match(code, /Destroying:Connect/);
  assert.match(code, /task\.(spawn|wait|delay)/);
  assert.doesNotMatch(code, /(?<![.\w])wait\s*\(/);
});

test("T08 preview.luau is exactly the 25-line public header of client.luau", async () => {
  const code = await readAsset("client.luau");
  const preview = await readAsset("preview.luau");
  const lines = code.split(/\r?\n/);
  const previewLines = preview.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");

  assert.equal(previewLines.length, 25);
  assert.deepEqual(previewLines, lines.slice(0, 25));
  for (const line of previewLines) {
    assert.match(line, /^\s*--/, "preview lines must be public docs/signatures only");
  }
});

test("public directory never exposes paid Luau source files", async () => {
  async function walk(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...(await walk(full)));
      else out.push(full);
    }
    return out;
  }
  const files = await walk(path.join(ROOT, "public"));
  const leaked = files.filter((f) => /(?:client|server|module)\.luau$/.test(f));
  assert.deepEqual(leaked, []);
});
