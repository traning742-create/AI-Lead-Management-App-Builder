import { getEffectiveSettings } from "@/lib/settings";

export interface OutboundCallParams {
  leadId: string;
  name: string;
  phone: string; // E.164 e.g. +919876543210
  interest: string;
}

export interface OutboundCallResult {
  triggered: boolean;
  provider: "retell" | "vapi";
  externalCallId?: string;
  error?: string;
  skippedReason?: string;
}

/**
 * Triggers an immediate outbound AI voice call via Retell AI or Vapi.ai,
 * supporting Indian +91 numbers routed over Plivo/Exotel SIP trunks.
 */
export async function triggerOutboundAICall(
  params: OutboundCallParams
): Promise<OutboundCallResult> {
  const settings = await getEffectiveSettings();
  const provider = settings.voice_provider;
  const apiKey = process.env.VOICE_AI_API_KEY;
  const agentId = settings.voice_agent_id || process.env.VOICE_AGENT_ID;
  const fromNumber = settings.voice_from_number || process.env.VOICE_FROM_NUMBER;
  const sipTrunk = settings.sip_trunk_provider || process.env.SIP_TRUNK_PROVIDER || "exotel";

  if (!apiKey || !agentId) {
    return {
      triggered: false,
      provider,
      skippedReason:
        "VOICE_AI_API_KEY or VOICE_AGENT_ID is not configured. Lead saved as NEW.",
    };
  }

  const dynamicVariables = {
    name: params.name,
    lead_id: params.leadId,
    interest: params.interest,
    system_prompt: settings.system_prompt,
    qualifying_questions: settings.qualifying_questions.join(" | "),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    if (provider === "vapi") {
      const vapiBody: Record<string, unknown> = {
        assistantId: agentId,
        customer: {
          number: params.phone,
          name: params.name,
        },
        assistantOverrides: {
          variableValues: dynamicVariables,
        },
        metadata: {
          lead_id: params.leadId,
          name: params.name,
          sip_trunk_provider: sipTrunk,
        },
      };

      if (process.env.VAPI_PHONE_NUMBER_ID) {
        vapiBody.phoneNumberId = process.env.VAPI_PHONE_NUMBER_ID;
      }

      const response = await fetch("https://api.vapi.ai/call/phone", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(vapiBody),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return {
          triggered: false,
          provider,
          error: `Vapi API error (${response.status}): ${JSON.stringify(data)}`,
        };
      }

      return {
        triggered: true,
        provider,
        externalCallId: typeof data.id === "string" ? data.id : undefined,
      };
    }

    // Default: Retell AI v2 phone call endpoint (compatible with Plivo/Exotel custom SIP trunks)
    if (!fromNumber) {
      return {
        triggered: false,
        provider,
        skippedReason: "VOICE_FROM_NUMBER is required for Retell outbound calls.",
      };
    }

    const retellBody = {
      from_number: fromNumber,
      to_number: params.phone,
      override_agent_id: agentId,
      retell_llm_dynamic_variables: dynamicVariables,
      metadata: {
        lead_id: params.leadId,
        name: params.name,
        sip_trunk_provider: sipTrunk,
      },
    };

    const response = await fetch("https://api.retellai.com/v2/create-phone-call", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(retellBody),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        triggered: false,
        provider,
        error: `Retell API error (${response.status}): ${JSON.stringify(data)}`,
      };
    }

    return {
      triggered: true,
      provider,
      externalCallId: typeof data.call_id === "string" ? data.call_id : undefined,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown network error";
    return {
      triggered: false,
      provider,
      error: `Voice AI request failed: ${message}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}
