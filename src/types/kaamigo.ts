export type Trade = "Electrical" | "Plumbing" | "AC & Appliance";

export type TechnicianStatus = "AVAILABLE" | "BUSY" | "OFFLINE" | "EXPIRED";

export type BookingLane = "URGENT" | "SCHEDULED";

export type BookingStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "BILLED"
  | "COMPLETED"
  | "CANCELLED";

export type PaymentMethod = "UPI" | "CASH" | null;

export type ApplicationStatus = "PENDING" | "VERIFIED" | "ACTIVE" | "REJECTED" | "SUSPENDED";

export interface PartnerApplication {
  status: ApplicationStatus;
  experience: number;
  photo: string | null;
  payout: "UPI" | "Bank transfer";
  submitted_at: string;
  reason: string | null;
}

export interface Technician {
  application?: PartnerApplication | null;
  id: string;
  name: string;
  phone: string;
  trade: Trade;
  avatar_initials: string;
  rating: number;
  completed_jobs: number;
  verified: boolean;
  visiting_fee: number;
  lat: number;
  lng: number;
  distance_km: number;
  area_name: string;
  status: TechnicianStatus;
  availability_expires_at: string | null;
  wallet_balance: number;
  missed_pings: number;
  cancellation_rate: number;
  is_demo_live_pro: boolean;
}

export interface ServiceRules {
  customerFee:number;
  partnerFee:number;
  areaKm:number;
}
export type CaseType = "Complaint" | "Bill dispute" | "Report technician" | "Refund" | "Rework";
export interface SupportCase {
  category: CaseType;
  partner:string;
  detail:string;
  opened:number;
  status:"Open" | "In review" | "Resolved";
  replies:{at:number;message:string}[];
}
export type LedgerAction = "collection" | "refund" | "reversal";
export interface BookingOperations {
  cases?:SupportCase[];
  ledger?:Partial<Record<LedgerAction,{at:number;reference:string;amount:number}>>;
}
export type QuickMessage = "ARRIVED" | "CALL_ME" | "AT_GATE" | "WAIT";
export type BookingEvent = {
  kind: BookingStatus | QuickMessage | "REWORK" | "REASSIGNED" | "LOW_WALLET" | "CASE_OPEN" | "CASE_UPDATE" | "REFUND" | "REVERSAL";
  at: number;
  partner: string;
};

export interface Booking {
  operations?:BookingOperations | null;
  area_km?:number|null;
  activity?: BookingEvent[] | null;
  visit_at?: number | null;
  customer_feed?: string | null;
  offer_expires_at?: string | null;
  attempted_ids?: string[];
  max_visit_fee?: number;
  cancel_reason?: string | null;
  id: string;
  customer_name: string;
  customer_address: string;
  customer_lat: number;
  customer_lng: number;
  trade: Trade;
  lane: BookingLane;
  scheduled_slot: string | null;
  issue_photo_url: string | null;
  issue_note: string;
  ai_detected_issue: string | null;
  ai_confidence: number | null;
  ai_tools_checklist: string[];
  technician_id: string | null;
  status: BookingStatus;
  start_otp: string;
  otp_verified_at: string | null;
  platform_fee_customer: number;
  platform_fee_tech: number;
  wallet_deducted: boolean;
  labor_amount: number;
  parts_amount: number;
  receipt_photo_url: string | null;
  hardware_shop_name: string | null;
  hardware_bill_no: string | null;
  payment_method: PaymentMethod;
  warranty_expires_at: string | null;
  customer_rating: number | null;
  customer_review: string | null;
  created_at: string;
}

export interface WalletTransaction {
  id: string;
  technician_id: string;
  booking_id: string | null;
  amount: number;
  balance_after: number;
  description: string;
  created_at: string;
}

export interface DemoSettings {
  service_rules?: ServiceRules | null;
  id?: number;
  demo_speed_mode: boolean;
  updated_at?: string;
}

export interface KaamigoDatabaseSnapshot {
  technicians: Technician[];
  bookings: Booking[];
  wallet_transactions: WalletTransaction[];
  demo_settings: DemoSettings;
}

export type SamplePhotoId = "burnt-switch" | "leaking-sink" | "ac-drip";

export interface AiPhotoAnalysis {
  is_home_repair_issue: boolean;
  needs_manual_selection?: boolean;
  detected_object?: string | null;
  message?: string | null;
  trade: Trade | null;
  detected_issue: string | null;
  confidence: number | null;
  urgency_suggestion: BookingLane | null;
  tools_checklist: string[];
  safety_tip: string | null;
  source?: "gemini-2.5-flash" | "smart-fallback";
}

export interface CustomerBookingDraft {
  trade: Trade;
  lane: BookingLane;
  scheduled_slot: string | null;
  issue_photo_url: string | null;
  issue_note: string;
  sample_id: SamplePhotoId | null;
  ai_analysis: AiPhotoAnalysis | null;
}
