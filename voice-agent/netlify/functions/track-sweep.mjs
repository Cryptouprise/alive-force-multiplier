import { getStore } from "@netlify/blobs";
import { sweep, STORE_NAME } from "../../api/track.js";

export default async function handler() {
  try {
    await sweep({ store: getStore({ name: STORE_NAME, consistency: "strong" }) });
  } catch (e) { /* retry on the next run */ }
  return new Response(null, { status: 200 });
}

export const config = { schedule: "* * * * *" };
