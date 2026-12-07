// Runs after every file edit in Claude Code. Only content files trigger the validator, so
// a broken game or session is reported in the same turn it was written, not at build time.
import { spawnSync } from "node:child_process";

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  let path = "";
  try {
    path = JSON.parse(input)?.tool_input?.file_path ?? "";
  } catch {
    process.exit(0);
  }
  if (!/[\\/]content[\\/].+\.json$/.test(path)) process.exit(0);

  const result = spawnSync("npm", ["run", "--silent", "validate"], {
    cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    // Exit code 2 hands stderr back to Claude, which then fixes the file before moving on.
    process.stderr.write(result.stderr || result.stdout);
    process.exit(2);
  }
});
