import type {
  Booking,
  CaseType,
  LedgerAction,
  ServiceRules,
  SupportCase,
  Technician,
  WalletTransaction,
} from "@/types/kaamigo";

export const defaults: ServiceRules = { customerFee: 20, partnerFee: 30, areaKm: 3 };
export function validRules(value: ServiceRules) {
  return (
    value &&
    [value.customerFee, value.partnerFee].every((f) => Number.isInteger(f) && f >= 1 && f <= 500) &&
    [1, 2, 3].includes(value.areaKm)
  );
}
export const categories: CaseType[] = ["Complaint", "Bill dispute", "Report technician", "Refund"];
export function casesFor(b: Booking): SupportCase[] {
  const cases = b.operations?.cases ?? [];
  const rework = b.activity?.find((e) => e.kind === "REWORK");
  if (!rework || cases.some((c) => c.category === "Rework")) return cases;
  return [
    ...cases,
    {
      category: "Rework",
      status: "Open",
      detail: "Customer requested a free warranty visit.",
      partner: rework.partner,
      opened: rework.at,
      replies: [],
    },
  ];
}
export type OfficeCommand = { id: string; partner: string } & (
  | { action: "file"; category: CaseType; detail: string }
  | {
      action: "review";
      category: CaseType;
      status: "In review" | "Resolved";
      message: string;
      version: number;
    }
  | { action: "ledger"; entry: LedgerAction; reference: string }
  | { action: "assign"; to: string }
);
export function caseChange(
  b: Booking,
  cmd: Extract<OfficeCommand, { action: "file" | "review" }>,
  now: number,
): Booking {
  const cases = casesFor(b);
  const item = cases.find((c) => c.category === cmd.category);
  if (cmd.action === "file") {
    if (
      !categories.includes(cmd.category) ||
      item ||
      (cmd.category === "Refund" && (b.status !== "COMPLETED" || b.operations?.ledger?.refund)) ||
      (cmd.category === "Bill dispute" && !["BILLED", "COMPLETED"].includes(b.status))
    )
      throw new Error("That case is already on file or unavailable for this booking.");
    if (typeof cmd.detail !== "string" || cmd.detail.trim().length < 5 || cmd.detail.length > 700)
      throw new Error("Describe the issue in 5 to 700 characters.");
    const opened: SupportCase = {
      category: cmd.category,
      partner: cmd.partner,
      detail: cmd.detail.trim(),
      opened: now,
      status: "Open",
      replies: [],
    };
    return { ...b, operations: { ...b.operations, cases: [...cases, opened] } };
  }
  if (
    !item ||
    item.status === "Resolved" ||
    item.replies.length !== cmd.version ||
    !["In review", "Resolved"].includes(cmd.status)
  )
    throw new Error("This case has changed. Review the latest response.");
  if (typeof cmd.message !== "string" || cmd.message.trim().length < 5 || cmd.message.length > 700)
    throw new Error("Write a response of 5 to 700 characters.");
  const updated = {
    ...item,
    status: cmd.status,
    replies: [...item.replies, { at: now, message: cmd.message.trim() }],
  };
  return {
    ...b,
    operations: { ...b.operations, cases: cases.map((c) => (c === item ? updated : c)) },
  };
}

export function ledgerChange(
  b: Booking,
  t: Technician,
  cmd: Extract<OfficeCommand, { action: "ledger" }>,
  now: number,
) {
  const ledger = b.operations?.ledger ?? {};
  const { entry, reference } = cmd;
  if (!["collection", "refund", "reversal"].includes(entry) || ledger[entry])
    throw new Error("This entry is invalid or already recorded.");
  if (typeof reference !== "string" || reference.trim().length < 4 || reference.length > 100)
    throw new Error("Enter a reference or reason of 4 to 100 characters.");
  if (
    entry === "reversal"
      ? !b.wallet_deducted
      : b.status !== "COMPLETED" || (entry === "collection" && ledger.refund)
  )
    throw new Error("This transaction is unavailable for the current booking.");
  if (entry === "refund" && !ledger.collection)
    throw new Error("Record the original customer fee collection first.");
  const amount = entry === "reversal" ? b.platform_fee_tech : b.platform_fee_customer;
  const booking = {
    ...b,
    operations: {
      ...b.operations,
      ledger: { ...ledger, [entry]: { at: now, amount, reference: reference.trim() } },
    },
  };
  const changed: Technician[] = [];
  let transaction: WalletTransaction | undefined;
  if (entry === "reversal") {
    const balance = t.wallet_balance + amount;
    changed.push({ ...t, wallet_balance: balance });
    transaction = {
      id: "reversal-" + b.id,
      technician_id: t.id,
      booking_id: b.id,
      amount,
      balance_after: balance,
      created_at: new Date(now).toISOString(),
      description: "Job fee returned · " + reference.trim(),
    };
  }
  return { booking, changed, transaction };
}

export function financials(bookings: Booking[]) {
  return bookings.reduce(
    (r, b) => {
      const ledger = b.operations?.ledger;
      if (b.wallet_deducted) {
        r.expected += b.platform_fee_tech;
        r.wallet += b.platform_fee_tech - (ledger?.reversal?.amount ?? 0);
      }
      if (b.status === "COMPLETED") r.expected += b.platform_fee_customer;
      r.collected += ledger?.collection?.amount ?? 0;
      r.refunded += ledger?.refund?.amount ?? 0;
      return r;
    },
    { expected: 0, wallet: 0, collected: 0, refunded: 0 },
  );
}
