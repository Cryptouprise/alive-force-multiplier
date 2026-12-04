import { handleTokenRequest } from "../../api/token.js";

export function readKey() {
  const found = [];
  try {
    if (typeof Netlify !== "undefined" && Netlify.env && typeof Netlify.env.get === "function") {
      const value = Netlify.env.get("XAI_API_KEY");
      if (value) found.push(value);
    }
  } catch (err) { /* local tests have no Netlify global */ }
  const envValue = (typeof process !== "undefined" && process.env && process.env["XAI_API_KEY"]) || "";
  if (envValue) found.push(envValue);
  const prefixed = found.find((value) => typeof value === "string" && value.startsWith("xai-"));
  return prefixed || found.find((value) => typeof value === "string" && value) || "";
}

export default async function handler(req) {
  return handleTokenRequest(req, { env: { XAI_API_KEY: readKey() } });
}

export const config = { path: "/api/token" };
