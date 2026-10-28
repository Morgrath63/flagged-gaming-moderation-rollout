import { InfraiClient } from "./infrai_client.ts";
import { z } from "zod";

export type PlayerAsset = { assetId: string; ownerId: string; moderation: "queued" | "approved" | "rejected" };
export type LiveEvent = { eventId: string; asset: PlayerAsset; featureKey: string; rolloutJobId?: string };
export type ModerationDecision = { state: "moderation-queue" | "hold"; reason: string };

const liveEventBody = z.object({
  eventId: z.string().min(1),
  featureKey: z.string().min(1),
  asset: z.object({ assetId: z.string().min(1), ownerId: z.string().min(1), moderation: z.enum(["queued", "approved", "rejected"]) }),
});

export function decideModeration(asset: PlayerAsset, enabled: boolean): ModerationDecision {
  if (!enabled) return { state: "hold", reason: "feature-disabled" };
  if (asset.moderation === "queued") return { state: "moderation-queue", reason: "asset-awaits-review" };
  return { state: "hold", reason: "asset-already-reviewed" };
}

export async function prepareLiveEvent(client: InfraiClient, event: LiveEvent, userId: string): Promise<ModerationDecision> {
  liveEventBody.parse(event);
  const enabled = await client.isFeatureEnabled(event.featureKey, userId);
  await client.featureValue(event.featureKey, userId);
  return decideModeration(event.asset, enabled);
}

export async function scheduleCutover(client: InfraiClient, featureKey: string, taskUrl: string): Promise<string> {
  const job = await client.scheduleRollout("0 * * * *", taskUrl);
  return `${featureKey}:${job.job_id}`;
}
