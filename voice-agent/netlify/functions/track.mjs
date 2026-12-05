import { getStore } from "@netlify/blobs";
import { handleTrackRequest, STORE_NAME } from "../../api/track.js";

export default async function handler(req, context) {
  return handleTrackRequest(req, { store: getStore({ name: STORE_NAME, consistency: "strong" }), context });
}

export const config = { path: "/api/track" };
