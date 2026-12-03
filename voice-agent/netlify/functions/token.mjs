import { handleTokenRequest } from "../../api/token.js";

export function readKey() {
  try {
    if (typeof Netlify !== "undefined" && Netlify.env && typeof Netlify.env.get === "function") {
      const value = Netlify.env.get("XAI_API_KEY");
      if (value) return value;
    }
  } catch (err) { /* local tests have no Netlify global */ }
  return process.env.XAI_API_KEY || "";
}

export default async function handler(req) {
  return handleTokenRequest(req, { env: { XAI_API_KEY: readKey() } });
}

export const config = { path: "/api/token" };
