import { decideModeration } from "./rollout_service.ts";

const queued = { assetId: "asset-1", ownerId: "player-1", moderation: "queued" as const };
const result = decideModeration(queued, true);
if (result.state !== "moderation-queue") throw new Error(`Expected queue decision, got ${result.state}`);
const held = decideModeration(queued, false);
if (held.reason !== "feature-disabled") throw new Error(`Expected disabled decision, got ${held.reason}`);
console.log("moderation decision test passed");
