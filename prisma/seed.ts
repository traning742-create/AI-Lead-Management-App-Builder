import { PrismaClient, LeadStatus, ProductUnit } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");
  const defaultRepPasswordHash = hashPassword("Rep@1234");

  // 1. Default Qualification Settings
  await prisma.qualificationSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      system_prompt:
        "You are Ananya, a warm, crisp AI qualification specialist calling on behalf of ApexScale Growth Solutions in India. Speak politely in clear English (or Hinglish if the prospect prefers), confirm they just submitted an inquiry, and verify their budget, timeline, and decision-making intent in under 90 seconds.",
      qualifying_questions: [
        "Could you confirm the primary business goal or service you are looking to start?",
        "Do you have an allocated budget of at least INR 50,000 (or $600+) for this initiative?",
        "Are you looking to get started within the next 3 months?",
        "Are you the primary decision-maker or evaluating alongside a partner/team?",
      ],
      qualification_criteria:
        "Lead is QUALIFIED only if: (1) Confirmed budget >= INR 50,000 or clearly open to enterprise pricing, (2) Implementation timeline is under 3 months, and (3) Genuine business intent (not a student, job seeker, or spam). Otherwise DISQUALIFIED with a clear reason.",
      whatsapp_webhook_url: process.env.WHATSAPP_WEBHOOK_URL || "",
      slack_webhook_url: process.env.SLACK_WEBHOOK_URL || "",
      voice_provider: process.env.VOICE_AI_PROVIDER || "retell",
      voice_agent_id: process.env.VOICE_AGENT_ID || "",
      voice_from_number: process.env.VOICE_FROM_NUMBER || "+918040000000",
    },
  });

  // 2. Sales Reps for Round-Robin (default login password: Rep@1234)
  const rep1 = await prisma.salesRep.upsert({
    where: { email: "aarav.sharma@apexscale.in" },
    update: { password_hash: defaultRepPasswordHash },
    create: {
      name: "Aarav Sharma",
      email: "aarav.sharma@apexscale.in",
      phone_whatsapp: "+919820112233",
      password_hash: defaultRepPasswordHash,
      is_active: true,
      last_assigned_at: new Date(Date.now() - 1000 * 60 * 120),
    },
  });

  const rep2 = await prisma.salesRep.upsert({
    where: { email: "priya.nair@apexscale.in" },
    update: { password_hash: defaultRepPasswordHash },
    create: {
      name: "Priya Nair",
      email: "priya.nair@apexscale.in",
      phone_whatsapp: "+919845098765",
      password_hash: defaultRepPasswordHash,
      is_active: true,
      last_assigned_at: new Date(Date.now() - 1000 * 60 * 60),
    },
  });

  await prisma.salesRep.upsert({
    where: { email: "rohan.verma@apexscale.in" },
    update: { password_hash: defaultRepPasswordHash },
    create: {
      name: "Rohan Verma",
      email: "rohan.verma@apexscale.in",
      phone_whatsapp: "+919811234567",
      password_hash: defaultRepPasswordHash,
      is_active: false,
      last_assigned_at: null,
    },
  });

  // 3. Sample Leads & Call Logs if database is empty
  const existingLeads = await prisma.lead.count();
  if (existingLeads === 0) {
    const qualifiedLead = await prisma.lead.create({
      data: {
        name: "Vikramaditya Mehta",
        phone: "+919810445566",
        email: "vikram@finbridge.in",
        interest: "AI Voice Qualification & CRM Automation",
        gclid: "Cj0KCQiA5rGuBhCnARIsAN11vgQ8demoGclid01",
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: "india_b2b_voice_ai_q4",
        consent_given: true,
        status: LeadStatus.QUALIFIED,
        assigned_rep_id: rep1.id,
      },
    });

    await prisma.callLog.create({
      data: {
        lead_id: qualifiedLead.id,
        external_call_id: "demo_call_qualified_001",
        duration_seconds: 84,
        transcript:
          "Agent: Hi Vikramaditya, this is Ananya calling from ApexScale regarding your inquiry on AI Voice Qualification. Do you have a quick minute?\nLead: Yes, sure. We get around 400 Google Ads leads a week and our team misses half of them.\nAgent: Got it. Are you looking to deploy this within the next 3 months, and do you have a monthly budget above INR 50,000?\nLead: Yes, we want to go live this month. Budget is around 80k INR per month.\nAgent: Wonderful, I'm assigning Aarav, our senior solutions advisor, to send you a WhatsApp invite and walkthrough right away.",
        ai_summary:
          "Vikramaditya Mehta runs a B2B team receiving ~400 Google Ads leads weekly and wants to deploy AI voice qualification within this month. He confirmed an INR 80,000/month budget and immediate decision authority.",
        recording_url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
        is_qualified: true,
        disqualification_reason: null,
        structured_analysis: {
          budget_confirmed: true,
          budget_amount: "INR 80,000/month",
          timeline_under_3_months: true,
          timeline: "This month",
          genuine_intent: true,
        },
      },
    });

    const disqualifiedLead = await prisma.lead.create({
      data: {
        name: "Karan Joshi",
        phone: "+919765432109",
        email: "karan.j.student@gmail.com",
        interest: "Performance Marketing Suite",
        gclid: "Cj0KCQiA5rGuBhCnARIsAN11vgQ8demoGclid02",
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: "india_b2b_voice_ai_q4",
        consent_given: true,
        status: LeadStatus.DISQUALIFIED,
      },
    });

    await prisma.callLog.create({
      data: {
        lead_id: disqualifiedLead.id,
        external_call_id: "demo_call_disqualified_002",
        duration_seconds: 47,
        transcript:
          "Agent: Hi Karan, this is Ananya calling from ApexScale regarding your inquiry. Are you exploring this for a business right now?\nLead: Oh actually I'm a final-year college student researching AI voice agents for my capstone project, no budget right now.\nAgent: Thanks for letting me know, Karan! Good luck with your project.",
        ai_summary:
          "Karan Joshi is a college student researching AI voice agents for an academic project rather than a commercial deployment. He confirmed zero budget and no near-term purchasing intent.",
        recording_url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
        is_qualified: false,
        disqualification_reason:
          "Academic/student inquiry with no commercial budget or purchasing timeline.",
        structured_analysis: {
          budget_confirmed: false,
          timeline_under_3_months: false,
          genuine_intent: false,
        },
      },
    });

    await prisma.lead.create({
      data: {
        name: "Sneha Kulkarni",
        phone: "+919900112233",
        email: "sneha@medcareclinics.in",
        interest: "WhatsApp & Voice Lead Routing",
        utm_source: "linkedin",
        utm_medium: "paid_social",
        utm_campaign: "healthcare_clinics_in",
        consent_given: true,
        status: LeadStatus.CONTACTED,
        assigned_rep_id: rep2.id,
      },
    });
  }

  // 4. Sample Products / Services Catalog
  const sampleProducts = [
    {
      sku_code: "SKU-VOICE-01",
      name: "AI Voice Qualification Platform (Annual License)",
      description: "Automated outbound AI qualification calls with CRM sync and call scoring",
      hsn_sac_code: "998314",
      unit: ProductUnit.SET,
      base_price: 75000,
      tax_rate: 18,
      is_active: true,
    },
    {
      sku_code: "SKU-SIP-02",
      name: "India +91 Plivo/Exotel SIP Trunk Integration",
      description: "Dedicated Indian DID provisioning & SIP trunk setup",
      hsn_sac_code: "998413",
      unit: ProductUnit.NOS,
      base_price: 25000,
      tax_rate: 18,
      is_active: true,
    },
    {
      sku_code: "SKU-CRM-03",
      name: "WhatsApp & Slack Round-Robin Routing Module",
      description: "Instant qualified lead dispatch and round-robin assignment engine",
      hsn_sac_code: "998313",
      unit: ProductUnit.NOS,
      base_price: 18000,
      tax_rate: 18,
      is_active: true,
    },
    {
      sku_code: "SKU-TRN-04",
      name: "Enterprise Onboarding & Custom Prompt Engineering",
      description: "Dedicated implementation, script tuning, and team training",
      hsn_sac_code: "998319",
      unit: ProductUnit.PCS,
      base_price: 15000,
      tax_rate: 18,
      is_active: true,
    },
  ];

  for (const prod of sampleProducts) {
    await prisma.product.upsert({
      where: { sku_code: prod.sku_code },
      update: {},
      create: prod,
    });
  }

  console.log("Database seed completed.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
