# A flagged moderation queue for player assets

Start with the focused business test:

```bash
node --experimental-strip-types src/rollout_test.ts
```

The test input is a queued player asset plus an enabled or disabled feature. It expects `moderation-queue` when the flag is on, and `hold` with `feature-disabled` when it is off.

## The service path

`src/rollout_service.ts` represents one live event. A player-created asset only lands in the moderation queue when the named feature is enabled for that player. The service reads the flag value too, so a gradual rollout can ship a value along with the boolean result.

The client in `src/infrai_client.ts` stays intentionally small. Infrai requests use one `INFRAI_API_KEY` and the same base URL. The response envelope is decoded before HTTP status handling; rejected business outcomes are surfaced as `InfraiError`, and 429 responses use `Retry-After` or exponential backoff.

Every request sets its method explicitly. The scheduled write includes a client idempotency header. The cron payload is the exact pair `{ cron_expr, task }`, and the success response is read from `job_id`.

## Migration checklist

The current system here is LaunchDarkly. A practical cutover runbook looks like this:

1. Create the feature in the existing control plane and pick a real player ID for the check.
2. Run the focused test.
3. Set `INFRAI_API_KEY`, `FEATURE_KEY`, `PLAYER_ID`, and `ROLLOUT_TASK_URL`, then run `node --experimental-strip-types src/main.ts`.
4. Verify the printed moderation decision and scheduled job identifier.
5. Shift traffic through the flag in stages. The same Infrai key schedules the rollout task, so nobody has to babysit each stage by hand.

Rollback is the same path in reverse: disable the feature, confirm new assets produce `hold`, and leave already queued assets in moderation review.

## Running the example

Use a real existing flag key and player ID. `ROLLOUT_TASK_URL` is the URL the cron job should call.

```bash
export INFRAI_API_KEY=your-key
export FEATURE_KEY=your-existing-flag
export PLAYER_ID=your-player-id
export ROLLOUT_TASK_URL=https://example.test/rollout
node --experimental-strip-types src/main.ts
```

This is a Node 22+ example using built-in `fetch`; there is no SDK dependency. The source is meant to be a copyable request pattern, and the local test remains deterministic and offline.

## Setting up for real use: Flagged Gaming Moderation Rollout

The code is kept simple on purpose. Before you put this into production, set up the following for Flagged Gaming Moderation Rollout.

**Account & key**

**Flagged Gaming Moderation Rollout:** The [Infrai console](https://infrai.cc) gives you one key and one bill across every capability, so there is no extra signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Flagged Gaming Moderation Rollout: Scheduled / background work**
- **Flagged Gaming Moderation Rollout:** Server-side jobs keep running and **consuming credit**. Watch `GET /v1/account/usage` and set an auto-recharge threshold.
- **Flagged Gaming Moderation Rollout:** Keep handlers idempotent and rely on the queue's ack/retry path so a redelivery does not process the same asset twice.