// After tsc: ship the hand-written declaration for the generated image
// manifest, and make sure the CLI entry starts with a shebang and is executable.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const copies = [["src/react/manifest.generated.d.ts", "dist/react/manifest.generated.d.ts"]];
for (const [from, to] of copies) {
  fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true });
  fs.copyFileSync(path.join(root, from), path.join(root, to));
}
const bin = path.join(root, "dist/cli/bin.js");
const src = fs.readFileSync(bin, "utf8");
if (!src.startsWith("#!")) fs.writeFileSync(bin, "#!/usr/bin/env node\n" + src);
try {
  fs.chmodSync(bin, 0o755);
} catch {
  /* Windows */
}
