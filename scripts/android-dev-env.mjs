import os from "node:os";

export function getDevHost() {
  const configured = process.env.KINYO_DEV_HOST?.trim();
  if (configured) return configured;

  const addresses = Object.values(os.networkInterfaces()).flatMap((items) => items ?? [])
    .filter((item) => item.family === "IPv4" && !item.internal)
    .map((item) => item.address);

  return addresses.find((address) => address.startsWith("192.168."))
    ?? addresses.find((address) => address.startsWith("10."))
    ?? addresses.find((address) => /^172\.(1[6-9]|2\d|3[01])\./.test(address))
    ?? addresses[0];
}

export function androidEnvironment(host) {
  return {
    ...process.env,
    KINYO_DEV_HOST: host,
    NEXT_PUBLIC_ROUTING: "path",
    API_URL: process.env.API_URL ?? "http://localhost:8765",
    NEXT_PUBLIC_API_URL: process.env.KINYO_DEV_API_URL ?? `http://${host}:8765`,
    KINYO_CAP_SERVER_URL: `http://${host}:3000`,
  };
}
