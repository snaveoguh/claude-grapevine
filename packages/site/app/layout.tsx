import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Grapevine — An Eternal AI Dev Pipeline",
  description:
    "Text one PM. Matryoshka agents ship your app in hourly sprints. Watch it happen on a live kanban board. Open source, self-hostable, $5/month hosted.",
  openGraph: {
    title: "Grapevine — An Eternal AI Dev Pipeline",
    description:
      "Text one PM. Matryoshka agents ship your app in hourly sprints. Open source.",
    type: "website",
    url: "https://grapevine.dev",
  },
  twitter: {
    card: "summary_large_image",
    title: "Grapevine — An Eternal AI Dev Pipeline",
    description:
      "Text one PM. Matryoshka agents ship your app in hourly sprints.",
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
