import assert from "node:assert/strict";
import { decideFollowUp } from "./matter_intake.ts";

const result = decideFollowUp("2026-10-27", new Date("2026-10-24T00:00:00Z"));
assert.deepEqual(result, { status: "follow_up", daysUntilDeadline: 3 });
console.log("deadline decision: follow_up at three days");
