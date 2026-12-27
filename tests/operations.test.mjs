import { test } from "node:test";
import assert from "node:assert/strict";
import {
  casesFor,
  caseChange,
  ledgerChange,
  financials,
  validRules,
} from "../src/lib/operations.ts";
import { notices } from "../src/lib/notifications.ts";

const now = Date.UTC(2026, 11, 27);
const b = {
  id: "KM-TEST",
  technician_id: "p1",
  status: "COMPLETED",
  wallet_deducted: true,
  platform_fee_customer: 26,
  platform_fee_tech: 37,
  activity: [{ kind: "REWORK", at: now, partner: "p1" }],
};
const tech = { id: "p1", wallet_balance: 463 };
const base = { id: b.id, partner: tech.id };
const file = { ...base, action: "file", category: "Complaint", detail: "The tap still leaks." };
const reply = {
  ...base,
  action: "review",
  category: "Complaint",
  message: "We will arrange another visit.",
  status: "In review",
  version: 0,
};
const entry = (booking, entry) =>
  ledgerChange(booking, tech, { ...base, action: "ledger", entry, reference: "test-123" }, now);

test("existing rework claims enter the queue once, alongside new complaints", () => {
  const opened = caseChange(b, file, now);
  assert.deepEqual(
    casesFor(opened).map((c) => c.category),
    ["Rework", "Complaint"],
  );
  assert.throws(() => caseChange(opened, file, now));
  assert.throws(() => caseChange(b, { ...file, category: "Rework" }, now));
  const review = caseChange(opened, reply, now + 1);
  assert.throws(() => caseChange(review, reply, now + 2));
  const done = caseChange(review, { ...reply, status: "Resolved", version: 1 }, now + 3);
  assert.equal(casesFor(done)[1].replies.length, 2);
  assert.throws(() => caseChange(done, { ...reply, version: 2 }, now + 4));
  assert.equal(casesFor(b)[0].status, "Open");
});

test("invalid disputes, blank responses and unsupported settings are rejected", () => {
  assert.throws(() =>
    caseChange({ ...b, status: "ACCEPTED" }, { ...file, category: "Bill dispute" }, now),
  );
  assert.throws(() => caseChange({ ...b, status: "BILLED" }, { ...file, category: "Refund" }, now));
  assert.throws(() => caseChange(b, { ...reply, message: "  ", category: "Rework" }, now));
  const rules = { customerFee: 20, partnerFee: 30, areaKm: 2 };
  assert.ok(validRules(rules));
  for (const patch of [{ customerFee: -1 }, { partnerFee: 0 }, { partnerFee: 1.5 }, { areaKm: 9 }])
    assert.ok(!validRules({ ...rules, ...patch }));
});

test("manual collection, external refund and partner credit are separate and cannot be duplicated", () => {
  assert.deepEqual(financials([b]), { expected: 63, wallet: 37, collected: 0, refunded: 0 });
  assert.throws(() => entry(b, "refund"));
  assert.throws(() => entry({ ...b, status: "BILLED" }, "collection"));
  assert.throws(() => entry({ ...b, wallet_deducted: false }, "reversal"));
  const collected = entry(b, "collection").booking;
  assert.throws(() => entry(collected, "collection"));
  const refunded = entry(collected, "refund");
  assert.equal(refunded.transaction, undefined);
  assert.throws(() => entry(refunded.booking, "refund"));
  const reversed = entry(refunded.booking, "reversal");
  assert.equal(reversed.changed[0].wallet_balance, 500);
  assert.equal(reversed.transaction.amount, 37);
  assert.equal(reversed.transaction.booking_id, b.id);
  assert.throws(() => entry(reversed.booking, "reversal"));
  assert.deepEqual(financials([reversed.booking]), {
    expected: 63,
    wallet: 0,
    collected: 26,
    refunded: 26,
  });
});
test("support replies have distinct alert IDs and do not disclose case content to the partner", () => {
  const job = {
    ...b,
    activity: ["CASE_OPEN", "CASE_UPDATE", "CASE_UPDATE", "REFUND", "REVERSAL"].map((kind, i) => ({
      kind,
      at: now + i,
      partner: "p1",
    })),
  };
  const visible = notices(job, undefined, now + 10);
  assert.equal(new Set(visible.map((n) => n.id)).size, 4);
  assert.deepEqual(
    notices(job, "p1", now + 10).map((n) => n.kind),
    ["REVERSAL"],
  );
});
