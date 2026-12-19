import type {
  AiPhotoAnalysis,
  SamplePhotoId,
  Trade,
} from "@/types/kaamigo";

export interface ExpoSamplePhoto {
  id: SamplePhotoId;
  label: string;
  shortLabel: string;
  trade: Trade;
  imageUrl: string;
  defaultNote: string;
  analysis: AiPhotoAnalysis;
}

export const EXPO_SAMPLE_PHOTOS: ExpoSamplePhoto[] = [
  {
    id: "burnt-switch",
    label: "Burnt Switch",
    shortLabel: "Burnt Switch",
    trade: "Electrical",
    imageUrl: "/samples/burnt-switchboard.svg",
    defaultNote: "Bedroom 6A switch sparked and stopped working.",
    analysis: {
      is_home_repair_issue: true,
      trade: "Electrical",
      detected_issue: "Burnt 6A Modular Switch",
      confidence: 96,
      urgency_suggestion: "URGENT",
      tools_checklist: ["6A Switch", "Voltage Tester", "Insulation Tape", "Screwdriver"],
      safety_tip:
        "Switch off the room MCB until the electrician arrives.",
      source: "smart-fallback",
    },
  },
  {
    id: "leaking-sink",
    label: "Leaking Sink Pipe",
    shortLabel: "Leaking Sink Pipe",
    trade: "Plumbing",
    imageUrl: "/samples/leaking-sink-pipe.svg",
    defaultNote: "Under-sink PVC pipe joint is dripping continuously.",
    analysis: {
      is_home_repair_issue: true,
      trade: "Plumbing",
      detected_issue: "Leaking Sink P-Trap Joint",
      confidence: 95,
      urgency_suggestion: "URGENT",
      tools_checklist: ["P-Trap Washer", "PTFE Tape", "Pipe Wrench", "Sealant"],
      safety_tip:
        "Turn off the under-sink angle valve and place a bucket beneath the joint.",
      source: "smart-fallback",
    },
  },
  {
    id: "ac-drip",
    label: "AC Dripping",
    shortLabel: "AC Dripping",
    trade: "AC & Appliance",
    imageUrl: "/samples/ac-water-dripping.svg",
    defaultNote: "Split AC indoor unit dripping water down the bedroom wall.",
    analysis: {
      is_home_repair_issue: true,
      trade: "AC & Appliance",
      detected_issue: "Clogged AC Drain Line Drip",
      confidence: 94,
      urgency_suggestion: "URGENT",
      tools_checklist: ["Drain Flush Gun", "Drain Hose", "Fin Brush", "Clamp Meter"],
      safety_tip:
        "Turn off the AC stabilizer switch and keep electronics away from the damp wall.",
      source: "smart-fallback",
    },
  },
];

export const SCHEDULED_SLOTS: string[] = [
  "Today, 4–6 PM",
  "Today, 6–8 PM",
  "Tomorrow, 10–12 PM",
  "Tomorrow, 2–4 PM",
];

/**
 * Honest offline/no-API-key diagnostic helper:
 * - Returns specific diagnoses ONLY for the 3 built-in sample photos OR when the user
 *   provided descriptive home-repair keywords in their note/filename.
 * - For any unknown uploaded image without an API key, never fabricates a fake "% Match";
 *   instead cleanly attaches the photo for technician review and prompts manual trade choice.
 */
export function buildSmartFallbackAnalysis(params: {
  sampleId?: SamplePhotoId | null;
  note?: string;
  fileName?: string;
}): AiPhotoAnalysis {
  const { sampleId, note = "", fileName = "" } = params;

  if (sampleId) {
    const matched = EXPO_SAMPLE_PHOTOS.find((s) => s.id === sampleId);
    if (matched) {
      return { ...matched.analysis, source: "smart-fallback" };
    }
  }

  const text = `${note} ${fileName}`.toLowerCase().trim();

  if (
    /\b(ac|air\s*cond|split\s*ac|cooling|compressor|fridge|refrigerator|washing\s*machine|stabilizer|gas\s*refill|ac\s*drip)\b/.test(
      text
    )
  ) {
    const isCoolingLoss = /\b(not\s*cool|warm|gas|compressor)\b/.test(text);
    return {
      is_home_repair_issue: true,
      trade: "AC & Appliance",
      detected_issue: isCoolingLoss
        ? "Low AC Cooling / Gas Check"
        : "Clogged AC Drain Line Drip",
      confidence: 92,
      urgency_suggestion: "URGENT",
      tools_checklist: isCoolingLoss
        ? ["Manifold Gauge", "Clamp Meter", "Coil Wash Kit", "Capacitor"]
        : ["Drain Flush Gun", "Drain Hose", "Fin Brush", "Clamp Meter"],
      safety_tip:
        "Turn off the AC isolator switch until inspection.",
      source: "smart-fallback",
    };
  }

  if (
    /\b(pipe|leak|leaking|sink|tap|faucet|flush|toilet|bathroom|plumb|drain|valve|water\s*drip|seepage|geyser)\b/.test(
      text
    )
  ) {
    const isTap = /\b(tap|faucet|mixer|valve)\b/.test(text);
    return {
      is_home_repair_issue: true,
      trade: "Plumbing",
      detected_issue: isTap
        ? "Worn Tap Cartridge Leak"
        : "Leaking Sink P-Trap Joint",
      confidence: 93,
      urgency_suggestion: "URGENT",
      tools_checklist: isTap
        ? ["15mm Cartridge", "PTFE Tape", "Spanner Set", "O-Ring Kit"]
        : ["P-Trap Washer", "PTFE Tape", "Pipe Wrench", "Sealant"],
      safety_tip:
        "Close the nearest angle valve to stop water flow until the plumber arrives.",
      source: "smart-fallback",
    };
  }

  if (
    /\b(switch|socket|spark|sparked|burnt|mcb|trip|tripping|wire|wiring|fan|regulator|light|electric|power|short\s*circuit|inverter)\b/.test(
      text
    )
  ) {
    const isFan = /\b(fan|capacitor|regulator|ceiling)\b/.test(text);
    const isMcb = /\b(mcb|trip|breaker|fuse)\b/.test(text);
    return {
      is_home_repair_issue: true,
      trade: "Electrical",
      detected_issue: isFan
        ? "Faulty Ceiling Fan Capacitor"
        : isMcb
        ? "Tripping Distribution MCB"
        : "Burnt 6A Modular Switch",
      confidence: 94,
      urgency_suggestion: isFan ? "SCHEDULED" : "URGENT",
      tools_checklist: isFan
        ? ["2.5 µF Capacitor", "Step Regulator", "Voltage Tester", "Pliers"]
        : isMcb
        ? ["16A/32A MCB", "Multimeter", "Insulation Tape", "Screwdriver"]
        : ["6A Switch", "Voltage Tester", "Insulation Tape", "Screwdriver"],
      safety_tip: isFan
        ? null
        : "Switch off the room MCB until the electrician arrives.",
      source: "smart-fallback",
    };
  }

  // Honest unknown-image fallback when offline / no GEMINI_API_KEY: zero fabricated match!
  return {
    is_home_repair_issue: true,
    needs_manual_selection: true,
    trade: null,
    detected_issue: null,
    confidence: null,
    urgency_suggestion: null,
    tools_checklist: [],
    safety_tip: null,
    message:
      "Photo attached for technician review — select your service category above",
    source: "smart-fallback",
  };
}
