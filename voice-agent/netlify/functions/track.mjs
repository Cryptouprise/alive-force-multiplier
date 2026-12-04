import { getStore } from "@netlify/blobs";
import { handleTrackRequest, STORE_NAME } from "../../api/track.js";

export default async function handler(req, context) {
  return handleTrackRequest(req, { store: getStore(STORE_NAME), context });
}

export const config = { path: "/api/track" };
