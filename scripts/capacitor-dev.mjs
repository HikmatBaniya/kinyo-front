import { spawnSync } from "node:child_process";
import { getDevHost, androidEnvironment } from "./android-dev-env.mjs";

const host = getDevHost();
if (!host) {
  console.error("No LAN IPv4 address found. Set KINYO_DEV_HOST to this computer's Wi-Fi IPv4 address and retry.");
  process.exit(1);
}

const env = androidEnvironment(host);
const result = spawnSync(process.execPath, ["node_modules/@capacitor/cli/bin/capacitor", "sync", "android"], {
  cwd: process.cwd(), env, stdio: "inherit",
});
process.exit(result.status ?? 1);
