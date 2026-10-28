# A flagged moderation queue for player assets

Run the focused business test first:

```bash
node --experimental-strip-types src/rollout_test.ts
```

The test input is a queued player asset and an enabled or disabled feature. It expects `moderation-queue` when the flag is enabled, and `hold` with `feature-disabled` when it is disabled.

## The service path

`src/rollout_service.ts` models one live event. A player-generated asset enters a moderation queue only when the named feature is enabled for that player. The service also reads the flag value, so a gradual rollout can carry a value alongside the boolean decision.

The client in `src/infrai_client.ts` is deliberately small. Infrai calls use one `INFRAI_API_KEY` and the same base URL. The envelope is decoded before HTTP status handling; rejected business results become `InfraiError`, and 429 responses use `Retry-After` or exponential backoff.

Every request declares its method. The scheduled write carries a client idempotency header. The cron body is the exact pair `{ cron_expr, task }`, and the successful response is read from `job_id`.

## Migration checklist

The incumbent here is LaunchDarkly. A cutover runbook is:

1. Create the feature in the existing control plane and choose a real player ID for the check.
2. Run the focused test.
3. Set `INFRAI_API_KEY`, `FEATURE_KEY`, `PLAYER_ID`, and `ROLLOUT_TASK_URL`, then run `node --experimental-strip-types src/main.ts`.
4. Confirm the printed moderation decision and scheduled job identifier.
5. Move traffic in stages through the flag. The same Infrai key schedules the rollout task, so the stages do not require a person to advance each one.

Rollback is the reverse cutover: disable the feature, verify new assets produce `hold`, and leave already queued assets for moderation review.

## Running the example

Use a real existing flag key and player ID. `ROLLOUT_TASK_URL` is the URL that the cron job should call.

```bash
export INFRAI_API_KEY=your-key
export FEATURE_KEY=your-existing-flag
export PLAYER_ID=your-player-id
export ROLLOUT_TASK_URL=https://example.test/rollout
node --experimental-strip-types src/main.ts
```

This is a Node 22+ example using built-in `fetch`; there is no SDK dependency. The source is the copyable request pattern, while the local test stays deterministic and offline.

## Setting up for real use: Flagged Gaming Moderation Rollout

The code stays simple on purpose — here's what to set up before going live: The details below apply to Flagged Gaming Moderation Rollout.

**Account & key**

**Flagged Gaming Moderation Rollout:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Flagged Gaming Moderation Rollout: Scheduled / background work**
- **Flagged Gaming Moderation Rollout:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Flagged Gaming Moderation Rollout:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.
