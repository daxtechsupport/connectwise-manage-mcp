// Stdio MCP harness: node scripts/mcpcall.mjs '<json array of {name, arguments}>'
// Runs this repo's dist/index.js. Loads CW_* vars from the Hermes .env
// ($HERMES_HOME/.env, else %LOCALAPPDATA%/hermes/.env) without printing them. MAXC caps output.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const hermesHome = process.env.HERMES_HOME ?? `${process.env.LOCALAPPDATA}/hermes`;
const env = { ...process.env, MCP_TRANSPORT: "stdio" };
for (const line of readFileSync(`${hermesHome}/.env`, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*(CW_[A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/);
  if (m) env[m[1]] = m[2];
}
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [process.env.MCP_ENTRY ?? fileURLToPath(new URL("../dist/index.js", import.meta.url))],
  env,
  stderr: "ignore",
});
const client = new Client({ name: "harness", version: "1" });
await client.connect(transport);
const calls = JSON.parse(process.argv[2]);
for (const c of calls) {
  const r = await client.callTool({ name: c.name, arguments: c.arguments });
  const text = r.content?.map((x) => x.text).join("\n") ?? "";
  console.log(`### ${c.name}${r.isError ? " ERROR" : ""}\n${text.slice(0, Number(process.env.MAXC ?? 3000))}`);
}
await client.close();
