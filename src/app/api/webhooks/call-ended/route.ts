import { NextRequest, NextResponse } from "next/server";
import { LeadStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyVoiceWebhookSignature } from "@/lib/webhook-security";
import { evaluateCallTranscript } from "@/lib/openai-eval";
import { allocateLeadRoundRobin } from "@/lib/allocation";
import { sendRepAssignmentAlert } from "@/lib/notifications";
import { getCurrentAdminSession } from "@/lib/auth";
import { archiveRecordingToPrivateBlob } from "@/lib/blob-storage";

interface NormalizedCallEndedEvent {
  ignored: boolean;
  ignoreReason?: string;
  leadId?: string;
  externalCallId?: string;
  durationSeconds: number;
  transcript: string;
  recordingUrl: string | null;
  platformSummary: string | null;
  platformAnalysis: Record<string, unknown> | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function extractCallEndedEvent(payload: Record<string, unknown>): NormalizedCallEndedEvent {
  // Format 1: Retell AI webhook (`{ event: "call_ended" | "call_analyzed", call: {...} }`)
  if (typeof payload.event === "string" && asRecord(payload.call)) {
    const event = payload.event;
    if (event !== "call_ended" && event !== "call_analyzed") {
      return {
        ignored: true,
        ignoreReason: `Ignored Retell event '${event}'`,
        durationSeconds: 0,
        transcript: "",
        recordingUrl: null,
        platformSummary: null,
        platformAnalysis: null,
      };
    }

    const call = asRecord(payload.call)!;
    const metadata = asRecord(call.metadata);
    const dynamicVars = asRecord(call.retell_llm_dynamic_variables);
    const callAnalysis = asRecord(call.call_analysis);

    const leadId =
      (typeof metadata?.lead_id === "string" && metadata.lead_id) ||
      (typeof dynamicVars?.lead_id === "string" && dynamicVars.lead_id) ||
      undefined;

    let durationSeconds = 0;
    if (typeof call.duration_ms === "number") {
      durationSeconds = Math.round(call.duration_ms / 1000);
    } else if (
      typeof call.start_timestamp === "number" &&
      typeof call.end_timestamp === "number"
    ) {
      durationSeconds = Math.max(
        0,
        Math.round((call.end_timestamp - call.start_timestamp) / 1000)
      );
    }

    const customAnalysis = asRecord(callAnalysis?.custom_analysis_data);
    const platformAnalysis = customAnalysis || callAnalysis;

    return {
      ignored: false,
      leadId,
      externalCallId: typeof call.call_id === "string" ? call.call_id : undefined,
      durationSeconds,
      transcript: typeof call.transcript === "string" ? call.transcript : "",
      recordingUrl:
        typeof call.recording_url === "string" ? call.recording_url : null,
      platformSummary:
        typeof callAnalysis?.call_summary === "string"
          ? callAnalysis.call_summary
          : null,
      platformAnalysis,
    };
  }

  // Format 2: Vapi.ai webhook (`{ message: { type: "end-of-call-report", ... } }`)
  const vapiMessage = asRecord(payload.message);
  if (vapiMessage && typeof vapiMessage.type === "string") {
    if (vapiMessage.type !== "end-of-call-report") {
      return {
        ignored: true,
        ignoreReason: `Ignored Vapi message type '${vapiMessage.type}'`,
        durationSeconds: 0,
        transcript: "",
        recordingUrl: null,
        platformSummary: null,
        platformAnalysis: null,
      };
    }

    const call = asRecord(vapiMessage.call);
    const artifact = asRecord(vapiMessage.artifact);
    const analysis = asRecord(vapiMessage.analysis);
    const callMetadata = asRecord(call?.metadata);
    const overrides = asRecord(call?.assistantOverrides);
    const variableValues = asRecord(overrides?.variableValues);

    const leadId =
      (typeof callMetadata?.lead_id === "string" && callMetadata.lead_id) ||
      (typeof variableValues?.lead_id === "string" && variableValues.lead_id) ||
      undefined;

    const structuredData = asRecord(analysis?.structuredData);

    return {
      ignored: false,
      leadId,
      externalCallId: typeof call?.id === "string" ? call.id : undefined,
      durationSeconds:
        typeof vapiMessage.durationSeconds === "number"
          ? Math.round(vapiMessage.durationSeconds)
          : 0,
      transcript:
        (typeof artifact?.transcript === "string" && artifact.transcript) ||
        (typeof vapiMessage.transcript === "string" ? vapiMessage.transcript : ""),
      recordingUrl:
        (typeof artifact?.recordingUrl === "string" && artifact.recordingUrl) ||
        (typeof vapiMessage.recordingUrl === "string"
          ? vapiMessage.recordingUrl
          : null),
      platformSummary:
        typeof analysis?.summary === "string" ? analysis.summary : null,
      platformAnalysis: structuredData || analysis,
    };
  }

  // Format 3: Direct / normalized payload (useful for custom SIP webhooks or dashboard testing)
  const directMetadata = asRecord(payload.metadata);
  const directAnalysis = asRecord(payload.structured_analysis);
  const leadId =
    (typeof payload.lead_id === "string" && payload.lead_id) ||
    (typeof directMetadata?.lead_id === "string" && directMetadata.lead_id) ||
    undefined;

  return {
    ignored: false,
    leadId,
    externalCallId:
      typeof payload.external_call_id === "string"
        ? payload.external_call_id
        : typeof payload.call_id === "string"
          ? payload.call_id
          : undefined,
    durationSeconds:
      typeof payload.duration_seconds === "number"
        ? Math.round(payload.duration_seconds)
        : 0,
    transcript: typeof payload.transcript === "string" ? payload.transcript : "",
    recordingUrl:
      typeof payload.recording_url === "string" ? payload.recording_url : null,
    platformSummary:
      typeof payload.ai_summary === "string" ? payload.ai_summary : null,
    platformAnalysis: directAnalysis,
  };
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const isAdminSim =
      req.headers.get("x-internal-simulation") === "true" &&
      Boolean(await getCurrentAdminSession());
    const verification = isAdminSim
      ? { valid: true }
      : verifyVoiceWebhookSignature(rawBody, req.headers);

    if (!verification.valid) {
      return NextResponse.json(
        { error: verification.reason || "Unauthorized webhook signature." },
        { status: 401 }
      );
    }

    let parsedBody: Record<string, unknown>;
    try {
      parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const event = extractCallEndedEvent(parsedBody);
    if (event.ignored) {
      return NextResponse.json({ ok: true, ignored: true, reason: event.ignoreReason });
    }

    if (!event.leadId) {
      return NextResponse.json(
        { error: "Missing lead_id in call metadata or dynamic variables." },
        { status: 400 }
      );
    }

    const lead = await prisma.lead.findUnique({
      where: { id: event.leadId },
    });

    if (!lead) {
      return NextResponse.json(
        { error: `Lead '${event.leadId}' not found.` },
        { status: 404 }
      );
    }

    // Evaluate transcript against active qualification rules
    const evaluation = await evaluateCallTranscript({
      leadName: lead.name,
      leadInterest: lead.interest,
      transcript: event.transcript,
      platformAnalysis: event.platformAnalysis,
      platformSummary: event.platformSummary,
    });

    const structuredJson = evaluation.structured_analysis as Prisma.InputJsonValue;

    // Archive recording audio into Private Vercel Blob when BLOB_READ_WRITE_TOKEN is configured
    const storedRecordingUrl = await archiveRecordingToPrivateBlob(
      event.recordingUrl,
      lead.id,
      event.externalCallId || `call_${Date.now()}`
    );

    // Save or update CallLog (idempotent on external_call_id if provided)
    const callLog = event.externalCallId
      ? await prisma.callLog.upsert({
          where: { external_call_id: event.externalCallId },
          update: {
            duration_seconds: event.durationSeconds,
            transcript: event.transcript || "No transcript captured.",
            ai_summary: evaluation.ai_summary,
            recording_url: storedRecordingUrl,
            is_qualified: evaluation.is_qualified,
            disqualification_reason: evaluation.disqualification_reason,
            structured_analysis: structuredJson,
          },
          create: {
            lead_id: lead.id,
            external_call_id: event.externalCallId,
            duration_seconds: event.durationSeconds,
            transcript: event.transcript || "No transcript captured.",
            ai_summary: evaluation.ai_summary,
            recording_url: storedRecordingUrl,
            is_qualified: evaluation.is_qualified,
            disqualification_reason: evaluation.disqualification_reason,
            structured_analysis: structuredJson,
          },
        })
      : await prisma.callLog.create({
          data: {
            lead_id: lead.id,
            duration_seconds: event.durationSeconds,
            transcript: event.transcript || "No transcript captured.",
            ai_summary: evaluation.ai_summary,
            recording_url: storedRecordingUrl,
            is_qualified: evaluation.is_qualified,
            disqualification_reason: evaluation.disqualification_reason,
            structured_analysis: structuredJson,
          },
        });

    // If disqualified -> update status and stop
    if (!evaluation.is_qualified) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { status: LeadStatus.DISQUALIFIED },
      });

      return NextResponse.json({
        ok: true,
        status: LeadStatus.DISQUALIFIED,
        call_log: callLog,
      });
    }

    // If qualified -> mark QUALIFIED, run atomic round-robin, and dispatch alert
    const qualifiedLead = await prisma.lead.update({
      where: { id: lead.id },
      data: { status: LeadStatus.QUALIFIED },
    });

    const assignedRep = await allocateLeadRoundRobin(lead.id);

    let notificationResult = null;
    if (assignedRep) {
      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
      const alertRecordingUrl =
        storedRecordingUrl && storedRecordingUrl.startsWith("/") && appUrl
          ? `${appUrl}${storedRecordingUrl}`
          : storedRecordingUrl;

      notificationResult = await sendRepAssignmentAlert({
        lead: qualifiedLead,
        assignedRep,
        aiSummary: evaluation.ai_summary,
        recordingUrl: alertRecordingUrl,
        durationSeconds: event.durationSeconds,
      });
    }

    return NextResponse.json({
      ok: true,
      status: LeadStatus.QUALIFIED,
      assigned_rep: assignedRep,
      notification: notificationResult,
      call_log: callLog,
    });
  } catch (err) {
    console.error("[POST /api/webhooks/call-ended] Error:", err);
    return NextResponse.json(
      { error: "Internal server error processing call_ended webhook." },
      { status: 500 }
    );
  }
}
