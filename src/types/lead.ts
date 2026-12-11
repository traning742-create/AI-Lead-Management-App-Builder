export type LeadStatusType =
  | "NEW"
  | "CALLING"
  | "QUALIFIED"
  | "DISQUALIFIED"
  | "CONTACTED"
  | "PROPOSAL_SENT"
  | "WON"
  | "LOST";

export interface SalesRepDTO {
  id: string;
  name: string;
  email: string;
  phone_whatsapp: string;
  is_active: boolean;
  last_assigned_at: string | null;
  created_at: string;
  _count?: {
    leads: number;
  };
}

export interface CallLogDTO {
  id: string;
  lead_id: string;
  external_call_id: string | null;
  duration_seconds: number;
  transcript: string;
  ai_summary: string;
  recording_url: string | null;
  is_qualified: boolean;
  disqualification_reason: string | null;
  structured_analysis: Record<string, unknown> | null;
  created_at: string;
}

export interface LeadDTO {
  id: string;
  name: string;
  phone: string;
  email: string;
  interest: string;
  gclid: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  consent_given: boolean;
  status: LeadStatusType;
  assigned_rep_id: string | null;
  rep_notes: string | null;
  custom_fields: Record<string, string> | null;
  created_at: string;
  updated_at: string;
  assigned_rep: SalesRepDTO | null;
  call_logs: CallLogDTO[];
}

export interface DashboardMetricsDTO {
  totalLeads: number;
  callsTriggered: number;
  qualifiedCount: number;
  qualificationRate: number;
  statusCounts: Record<LeadStatusType, number>;
  leadsPerRep: Array<{
    id: string;
    name: string;
    is_active: boolean;
    lead_count: number;
  }>;
}
