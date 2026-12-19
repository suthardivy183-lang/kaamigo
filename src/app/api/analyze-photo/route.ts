import { NextResponse } from "next/server";
import { buildSmartFallbackAnalysis } from "@/data/expo-samples";
import type {
  AiPhotoAnalysis,
  BookingLane,
  SamplePhotoId,
  Trade,
} from "@/types/kaamigo";

interface AnalyzePhotoRequestBody {
  imageBase64?: string;
  mimeType?: string;
  note?: string;
  sampleId?: SamplePhotoId | null;
  fileName?: string;
}

interface RawGeminiDiagnosis {
  is_home_repair_issue?: boolean;
  detected_object?: string;
  message?: string;
  trade?: string;
  detected_issue?: string;
  confidence?: number;
  urgency_suggestion?: string;
  tools_checklist?: string[];
  safety_tip?: string;
}

const VALID_TRADES: Trade[] = ["Electrical", "Plumbing", "AC & Appliance"];
const VALID_LANES: BookingLane[] = ["URGENT", "SCHEDULED"];
const SUPPORTED_GEMINI_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

function extractBase64AndMime(
  inputBase64?: string,
  explicitMime?: string
): { data: string; mimeType: string } | null {
  if (!inputBase64) return null;
  const trimmed = inputBase64.trim();

  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    return {
      mimeType: explicitMime || dataUrlMatch[1],
      data: dataUrlMatch[2],
    };
  }

  return {
    mimeType: explicitMime || "image/jpeg",
    data: trimmed,
  };
}

function normalizeGeminiPayload(raw: RawGeminiDiagnosis): AiPhotoAnalysis {
  // Honest rejection when image is NOT a residential repair / electrical / plumbing / AC issue
  if (raw.is_home_repair_issue === false) {
    const detectedObj =
      typeof raw.detected_object === "string" &&
      raw.detected_object.trim().length > 0
        ? raw.detected_object.trim().slice(0, 48)
        : "non-repair item";

    const honestMessage =
      typeof raw.message === "string" && raw.message.trim().length > 8
        ? raw.message.trim()
        : `This looks like a ${detectedObj}, not a home repair issue. Please upload a photo of the broken item or continue by picking a service manually.`;

    return {
      is_home_repair_issue: false,
      detected_object: detectedObj,
      message: honestMessage,
      trade: null,
      detected_issue: null,
      confidence: null,
      urgency_suggestion: null,
      tools_checklist: [],
      safety_tip: null,
      source: "gemini-2.5-flash",
    };
  }

  const trade: Trade = VALID_TRADES.includes(raw.trade as Trade)
    ? (raw.trade as Trade)
    : "Electrical";

  const detected_issue =
    typeof raw.detected_issue === "string" && raw.detected_issue.trim().length > 2
      ? raw.detected_issue.trim().slice(0, 56)
      : `${trade} Repair Needed`;

  const numericConfidence = Number(raw.confidence);
  const confidence = Number.isFinite(numericConfidence)
    ? Math.min(99, Math.max(70, Math.round(numericConfidence)))
    : 88;

  const urgency_suggestion: BookingLane = VALID_LANES.includes(
    raw.urgency_suggestion as BookingLane
  )
    ? (raw.urgency_suggestion as BookingLane)
    : "URGENT";

  const tools_checklist = Array.isArray(raw.tools_checklist)
    ? raw.tools_checklist
        .filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0
        )
        .map((item) => item.trim())
        .slice(0, 4)
    : [];

  const safety_tip =
    typeof raw.safety_tip === "string" && raw.safety_tip.trim().length > 4
      ? raw.safety_tip.trim()
      : null;

  return {
    is_home_repair_issue: true,
    trade,
    detected_issue,
    confidence,
    urgency_suggestion,
    tools_checklist,
    safety_tip,
    source: "gemini-2.5-flash",
  };
}

export async function POST(request: Request) {
  let body: AnalyzePhotoRequestBody = {};
  try {
    body = (await request.json()) as AnalyzePhotoRequestBody;
  } catch {
    body = {};
  }

  const fallback = buildSmartFallbackAnalysis({
    sampleId: body.sampleId,
    note: body.note,
    fileName: body.fileName,
  });

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const hasValidKey =
    apiKey.length > 10 && !apiKey.toLowerCase().includes("your-");

  const parsedImage = extractBase64AndMime(body.imageBase64, body.mimeType);

  if (
    hasValidKey &&
    parsedImage &&
    SUPPORTED_GEMINI_MIMES.has(parsedImage.mimeType)
  ) {
    try {
      const prompt = [
        "You are Kaamigo's honest residential home-repair photo inspector for Indian households.",
        "STEP 1 — STRICT VALIDATION: First decide truthfully whether the image actually shows a home repair, electrical, plumbing, AC, or household appliance issue (e.g., switchboard, wiring, fan, MCB, pipe, tap, sink, drain, AC unit, fridge, washing machine, geyser).",
        "If the image is NOT a home repair issue (for example: a laptop screen, monitor, phone, selfie/person, face, food, notebook, book, desk, blank wall, vehicle, animal, screenshot, or unrelated object), you MUST set is_home_repair_issue = false, set detected_object to a short plain description of what you actually see (e.g., 'laptop screen', 'selfie', 'notebook'), and set message to: \"This looks like a <detected_object>, not a home repair issue. Please upload a photo of the broken item or continue by picking a service manually.\"",
        "NEVER fabricate a repair fault on an unrelated photo.",
        "STEP 2 — ONLY IF is_home_repair_issue = true: fill trade ('Electrical' | 'Plumbing' | 'AC & Appliance'), detected_issue (3-6 words), confidence (integer 75-98), urgency_suggestion ('URGENT' | 'SCHEDULED'), tools_checklist (3-4 concise tool/spare names like '6A Switch', 'Voltage Tester', 'Insulation Tape'), and safety_tip (one short 1-line homeowner safety tip ONLY if an electrical, water, or gas hazard applies; otherwise empty string).",
        body.note?.trim()
          ? `Optional customer note: "${body.note.trim()}"`
          : "Optional customer note: none",
      ].join("\n");

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;

      const geminiResponse = await fetch(geminiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(9000),
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: parsedImage.mimeType,
                    data: parsedImage.data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              required: ["is_home_repair_issue"],
              properties: {
                is_home_repair_issue: { type: "BOOLEAN" },
                detected_object: { type: "STRING" },
                message: { type: "STRING" },
                trade: {
                  type: "STRING",
                  enum: ["Electrical", "Plumbing", "AC & Appliance"],
                },
                detected_issue: { type: "STRING" },
                confidence: { type: "INTEGER" },
                urgency_suggestion: {
                  type: "STRING",
                  enum: ["URGENT", "SCHEDULED"],
                },
                tools_checklist: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                safety_tip: { type: "STRING" },
              },
            },
          },
        }),
      });

      if (geminiResponse.ok) {
        const resultJson = (await geminiResponse.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };

        const rawText =
          resultJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (rawText) {
          const parsed = JSON.parse(rawText) as RawGeminiDiagnosis;
          const normalized = normalizeGeminiPayload(parsed);
          return NextResponse.json({
            success: true,
            analysis: normalized,
          });
        }
      }
    } catch (err) {
      console.warn(
        "[Kaamigo AI] Gemini 2.5 Flash unavailable or timed out; falling back to honest offline validation.",
        err
      );
    }
  }

  return NextResponse.json({
    success: true,
    analysis: fallback,
  });
}
