import OpenAI from "openai";
import { getEffectiveSettings } from "@/lib/settings";

export interface TranscriptEvaluation {
  is_qualified: boolean;
  disqualification_reason: string | null;
  ai_summary: string;
  structured_analysis: Record<string, unknown>;
}

/**
 * Evaluates a post-call transcript against the configured qualification rules
 * using OpenAI GPT-4o-mini (or falls back to platform analysis / deterministic heuristics).
 */
export async function evaluateCallTranscript(input: {
  leadName: string;
  leadInterest: string;
  transcript: string;
  platformAnalysis?: Record<string, unknown> | null;
  platformSummary?: string | null;
}): Promise<TranscriptEvaluation> {
  const settings = await getEffectiveSettings();

  // If the voice platform already returned an explicit structured qualification verdict & summary
  if (
    input.platformAnalysis &&
    typeof input.platformAnalysis.is_qualified === "boolean" &&
    input.platformSummary &&
    input.platformSummary.trim().length > 10
  ) {
    return {
      is_qualified: input.platformAnalysis.is_qualified,
      disqualification_reason:
        typeof input.platformAnalysis.disqualification_reason === "string"
          ? input.platformAnalysis.disqualification_reason
          : input.platformAnalysis.is_qualified
            ? null
            : "Did not meet qualification criteria.",
      ai_summary: input.platformSummary.trim(),
      structured_analysis: input.platformAnalysis,
    };
  }

  const openAiKey = process.env.OPENAI_API_KEY;
  if (openAiKey && input.transcript.trim().length > 0) {
    try {
      const openai = new OpenAI({ apiKey: openAiKey });
      const model = process.env.OPENAI_EVAL_MODEL || "gpt-4o-mini";

      const completion = await openai.chat.completions.create({
        model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: [
              "You are a B2B lead qualification analyst.",
              "Evaluate the call transcript strictly against the qualification rules.",
              `Qualification Rules: ${settings.qualification_criteria}`,
              `Qualifying Questions: ${settings.qualifying_questions.join("; ")}`,
              "Return a valid JSON object with exact keys:",
              "- is_qualified (boolean)",
              "- disqualification_reason (string or null if qualified)",
              "- ai_summary (string: strictly 2 concise sentences summarizing who the lead is, their need, budget/timeline, and outcome)",
              "- structured_analysis (object with keys: budget_confirmed (boolean), budget_notes (string), timeline_under_3_months (boolean), timeline_notes (string), genuine_intent (boolean), key_takeaways (array of strings))",
            ].join("\n"),
          },
          {
            role: "user",
            content: JSON.stringify({
              lead_name: input.leadName,
              interest: input.leadInterest,
              transcript: input.transcript,
              platform_hints: input.platformAnalysis ?? null,
            }),
          },
        ],
      });

      const rawContent = completion.choices[0]?.message?.content;
      if (rawContent) {
        const parsed = JSON.parse(rawContent) as Record<string, unknown>;
        const isQualified = Boolean(parsed.is_qualified);
        const aiSummary =
          typeof parsed.ai_summary === "string" && parsed.ai_summary.trim()
            ? parsed.ai_summary.trim()
            : `${input.leadName} completed an AI qualification call regarding ${input.leadInterest}. Lead was marked ${isQualified ? "qualified" : "disqualified"} based on budget and timeline.`;

        return {
          is_qualified: isQualified,
          disqualification_reason: isQualified
            ? null
            : typeof parsed.disqualification_reason === "string" &&
                parsed.disqualification_reason.trim()
              ? parsed.disqualification_reason.trim()
              : "Did not satisfy budget, timeline, or intent rules.",
          ai_summary: aiSummary,
          structured_analysis:
            typeof parsed.structured_analysis === "object" &&
            parsed.structured_analysis !== null
              ? (parsed.structured_analysis as Record<string, unknown>)
              : {},
        };
      }
    } catch (err) {
      console.error("OpenAI evaluation failed, falling back to heuristic:", err);
    }
  }

  // Fallback heuristic when OPENAI_API_KEY is unset or unreachable
  const lower = input.transcript.toLowerCase();
  const hasNegativeSignal =
    /\b(student|capstone|no budget|zero budget|just looking|not interested|wrong number|next year|6 months|12 months)\b/.test(
      lower
    );
  const hasPositiveSignal =
    /\b(budget|inr|lakh|thousand|dollar|\$|this month|next month|weeks|immediately|urgent|ready|decision)\b/.test(
      lower
    );

  const isQualified =
    typeof input.platformAnalysis?.is_qualified === "boolean"
      ? input.platformAnalysis.is_qualified
      : hasPositiveSignal && !hasNegativeSignal;

  const summary =
    input.platformSummary?.trim() ||
    `${input.leadName} spoke with the AI voice agent regarding ${input.leadInterest}. Based on the call transcript, the lead was ${isQualified ? "qualified for immediate sales follow-up" : "disqualified due to missing budget, timeline, or commercial intent"}.`;

  return {
    is_qualified: isQualified,
    disqualification_reason: isQualified
      ? null
      : hasNegativeSignal
        ? "Transcript indicated student/non-commercial inquiry, missing budget, or timeline > 3 months."
        : "Insufficient confirmation of budget and <3 month timeline.",
    ai_summary: summary,
    structured_analysis: input.platformAnalysis ?? {
      fallback_heuristic: true,
      budget_confirmed: isQualified,
      timeline_under_3_months: isQualified,
      genuine_intent: !hasNegativeSignal,
    },
  };
}
