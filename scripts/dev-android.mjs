import { spawn } from "node:child_process";
import { getDevHost, androidEnvironment } from "./android-dev-env.mjs";

const host = getDevHost();
if (!host) {
  console.error("No LAN IPv4 address found. Set KINYO_DEV_HOST to this computer's Wi-Fi IPv4 address and retry.");
  process.exit(1);
}

const env = androidEnvironment(host);
console.log(`Kinyo Next.js dev server: http://${host}:3000 (path routing enabled)`);
console.log(`Browser API address: ${env.NEXT_PUBLIC_API_URL}`);
console.log("Configure the backend to bind 0.0.0.0:8765 and allow this frontend origin in CORS.");

const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--turbopack", "--hostname", "0.0.0.0"], {
  cwd: process.cwd(), env, stdio: "inherit",
});
next.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
