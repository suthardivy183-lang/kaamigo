import { test } from "node:test";
import assert from "node:assert/strict";
import { notices, devicePayload } from "../src/lib/notifications.ts";

const now = Date.UTC(2026, 11, 27, 10);
const event = (kind, partner = "p1", at = now) => ({ kind, partner, at });
const job = {
  id: "KM-DEMO",
  technician_id: "p1",
  status: "ACCEPTED",
  customer_name: "Test User",
  customer_address: "Private Street",
  start_otp: "1234",
  activity: [event("REQUESTED"), event("ACCEPTED"), event("ARRIVED"), event("WAIT")],
};
const kinds = (booking, partner, at = now) => notices(booking, partner, at).map((n) => n.kind);

test("each side sees incoming messages and only the assigned partner sees the job", () => {
  assert.deepEqual(kinds(job), ["ACCEPTED", "ARRIVED"]);
  assert.deepEqual(kinds(job, "p1"), ["REQUESTED", "WAIT"]);
  assert.deepEqual(kinds(job, "p2"), []);
  const payload = devicePayload(notices(job, undefined, now)[1]);
  assert.doesNotMatch(JSON.stringify(payload), /1234|Private Street|Test User/);
  assert.equal(payload.url, "/customer#booking=KM-DEMO");
});

test("only the replacement can get a live offer and it expires", () => {
  const reallocated = {
    ...job,
    status: "REQUESTED",
    technician_id: "p2",
    offer_expires_at: new Date(now + 60000).toISOString(),
    activity: [event("REQUESTED"), event("REASSIGNED", "p2")],
  };
  assert.deepEqual(kinds(reallocated, "p1"), []);
  const [item] = notices(reallocated, "p2", now);
  assert.equal(item.title, "New job request");
  assert.equal(item.until, now + 60000);
  assert.equal(notices({ ...reallocated, status: "ACCEPTED" }, "p2", now)[0].until, 0);
  const failed = {
    ...reallocated,
    status: "CANCELLED",
    cancel_reason: "NO_MATCH",
    activity: [event("CANCELLED", "p2")],
  };
  assert.deepEqual(kinds(failed, "p2"), []);
  assert.equal(notices(failed, undefined, now)[0].title, "No technician available");
});

test("visit alerts start 30 minutes before an accepted visit and stop when work starts", () => {
  const visit = { ...job, visit_at: now + 3600000 };
  for (const partner of [undefined, "p1"]) {
    assert.ok(!kinds(visit, partner, now + 1799999).includes("VISIT"));
    assert.ok(kinds(visit, partner, now + 1800000).includes("VISIT"));
    assert.ok(!kinds(visit, partner, visit.visit_at).includes("VISIT"));
    assert.ok(
      !kinds({ ...visit, status: "IN_PROGRESS" }, partner, now + 1800000).includes("VISIT"),
    );
  }
});

test("warranty reminders end after a claim or expiry and low wallet alerts stay private", () => {
  const paid = {
    ...job,
    status: "COMPLETED",
    warranty_expires_at: new Date(now + 86400000).toISOString(),
    activity: [event("LOW_WALLET"), event("BILLED"), event("COMPLETED")],
  };
  assert.deepEqual(kinds(paid), ["BILLED", "COMPLETED", "WARRANTY"]);
  assert.deepEqual(kinds(paid, "p1"), ["LOW_WALLET", "COMPLETED"]);
  assert.ok(!kinds(paid, undefined, now + 86400000).includes("WARRANTY"));
  const claimed = { ...paid, activity: [...paid.activity, event("REWORK")] };
  assert.ok(!kinds(claimed).includes("WARRANTY"));
  assert.ok(kinds(claimed, "p1").includes("REWORK"));
});
