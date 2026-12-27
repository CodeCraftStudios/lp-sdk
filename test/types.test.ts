import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");

function compile(project: string): string {
  try {
    return execFileSync(process.execPath, [tsc, "-p", project], { cwd: root, encoding: "utf8" });
  } catch (err: any) {
    return String(err.stdout || err.message);
  }
}

describe("type tests (built declarations, through the export map)", () => {
  it("compile under NodeNext resolution", () => {
    expect(compile("test/types/tsconfig.json")).toBe("");
  });
  it("compile under Bundler resolution (what a Next.js app uses)", () => {
    expect(compile("test/types/tsconfig.bundler.json")).toBe("");
  });
});
