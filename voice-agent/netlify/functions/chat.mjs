import { handleChatRequest } from "../../api/chat.js";
import { readKey } from "./token.mjs";

export default async function handler(req) {
  return handleChatRequest(req, { env: { XAI_API_KEY: readKey() } });
}

export const config = { path: "/api/chat" };
