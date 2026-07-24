import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Grapevine — Text Your PM, Progress Never Stops",
  description:
    "Your messenger is the dev interface. Autonomous agents make continuous incremental progress on your codebase. Open source, self-hostable.",
  openGraph: {
    title: "Grapevine — Text Your PM, Progress Never Stops",
    description:
      "Your messenger is the dev interface. Autonomous agents make continuous incremental progress on your codebase. Open source.",
    type: "website",
    url: "https://grapevine.dev",
  },
  twitter: {
    card: "summary_large_image",
    title: "Grapevine — Text Your PM, Progress Never Stops",
    description:
      "Your messenger is the dev interface. Autonomous agents make continuous incremental progress on your codebase.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
