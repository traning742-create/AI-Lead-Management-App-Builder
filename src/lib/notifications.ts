import { getEffectiveSettings } from "@/lib/settings";
import type { Lead, SalesRep } from "@prisma/client";

export interface RepAlertPayload {
  lead: Lead;
  assignedRep: SalesRep;
  aiSummary: string;
  recordingUrl: string | null;
  durationSeconds: number;
}

export interface NotificationDispatchResult {
  whatsappSent: boolean;
  slackSent: boolean;
  errors: string[];
}

/**
 * Dispatches qualified lead details, AI summary, and recording link
 * to WhatsApp and/or Slack webhooks for immediate sales rep follow-up.
 */
export async function sendRepAssignmentAlert(
  payload: RepAlertPayload
): Promise<NotificationDispatchResult> {
  const settings = await getEffectiveSettings();
  const whatsappUrl = settings.whatsapp_webhook_url?.trim();
  const slackUrl = settings.slack_webhook_url?.trim();

  const result: NotificationDispatchResult = {
    whatsappSent: false,
    slackSent: false,
    errors: [],
  };

  const { lead, assignedRep, aiSummary, recordingUrl, durationSeconds } = payload;

  // 1. WhatsApp Webhook (e.g., Interakt, AiSensy, Gupshup, Zapier, n8n, Make)
  if (whatsappUrl) {
    try {
      const res = await fetch(whatsappUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "qualified_lead_assigned",
          rep: {
            id: assignedRep.id,
            name: assignedRep.name,
            email: assignedRep.email,
            phone_whatsapp: assignedRep.phone_whatsapp,
          },
          lead: {
            id: lead.id,
            name: lead.name,
            phone: lead.phone,
            email: lead.email,
            interest: lead.interest,
            gclid: lead.gclid,
            utm_source: lead.utm_source,
            utm_medium: lead.utm_medium,
            utm_campaign: lead.utm_campaign,
          },
          call: {
            duration_seconds: durationSeconds,
            ai_summary: aiSummary,
            recording_url: recordingUrl,
          },
          message: [
            `🔥 *New Qualified Lead Assigned to ${assignedRep.name}*`,
            `• *Lead:* ${lead.name} (${lead.phone})`,
            `• *Email:* ${lead.email}`,
            `• *Interest:* ${lead.interest}`,
            `• *AI Summary:* ${aiSummary}`,
            recordingUrl ? `• *Recording:* ${recordingUrl}` : null,
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      });
      if (!res.ok) {
        result.errors.push(`WhatsApp webhook returned HTTP ${res.status}`);
      } else {
        result.whatsappSent = true;
      }
    } catch (err) {
      result.errors.push(
        `WhatsApp webhook error: ${err instanceof Error ? err.message : "Unknown"}`
      );
    }
  }

  // 2. Slack Incoming Webhook
  if (slackUrl) {
    try {
      const res = await fetch(slackUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `New Qualified Lead Assigned to ${assignedRep.name}: ${lead.name} (${lead.phone})`,
          blocks: [
            {
              type: "header",
              text: {
                type: "plain_text",
                text: `Qualified Lead Assigned -> ${assignedRep.name}`,
              },
            },
            {
              type: "section",
              fields: [
                { type: "mrkdwn", text: `*Lead Name:*\n${lead.name}` },
                { type: "mrkdwn", text: `*Phone:*\n${lead.phone}` },
                { type: "mrkdwn", text: `*Interest:*\n${lead.interest}` },
                {
                  type: "mrkdwn",
                  text: `*Campaign:*\n${lead.utm_source || "direct"} / ${lead.utm_campaign || "n/a"}`,
                },
              ],
            },
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `*AI Call Summary (${durationSeconds}s):*\n${aiSummary}`,
              },
            },
            ...(recordingUrl
              ? [
                  {
                    type: "section",
                    text: {
                      type: "mrkdwn",
                      text: `<${recordingUrl}|Listen to Call Recording>`,
                    },
                  },
                ]
              : []),
          ],
        }),
      });
      if (!res.ok) {
        result.errors.push(`Slack webhook returned HTTP ${res.status}`);
      } else {
        result.slackSent = true;
      }
    } catch (err) {
      result.errors.push(
        `Slack webhook error: ${err instanceof Error ? err.message : "Unknown"}`
      );
    }
  }

  return result;
}
