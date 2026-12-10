import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VoiceQualify AI | Instant Lead Qualification & Round-Robin Routing",
  description:
    "Automated lead capture with instant AI voice qualification calls in 10-15 seconds, GPT-4o-mini transcript scoring, and WhatsApp/Slack round-robin sales routing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}
