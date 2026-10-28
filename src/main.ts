import { InfraiClient } from "./infrai_client.ts";
import { prepareLiveEvent, scheduleCutover } from "./rollout_service.ts";

const key = process.env.INFRAI_API_KEY;
const featureKey = process.env.FEATURE_KEY;
const userId = process.env.PLAYER_ID;
const taskUrl = process.env.ROLLOUT_TASK_URL;

if (!key || !featureKey || !userId || !taskUrl) {
  throw new Error("Set INFRAI_API_KEY, FEATURE_KEY, PLAYER_ID, and ROLLOUT_TASK_URL");
}

const client = new InfraiClient(key);
const decision = await prepareLiveEvent(client, {
  eventId: "event-local",
  featureKey,
  asset: { assetId: "asset-local", ownerId: userId, moderation: "queued" },
}, userId);
const job = await scheduleCutover(client, featureKey, taskUrl);
console.log(JSON.stringify({ decision, job }));
