import "./globals.css";
import type { Metadata } from "next";
import { Inter, Fredoka, Unbounded } from "next/font/google";
import { connection } from "next/server";

import AuthGate from "./components/AuthGate";
import { readServerConfig, runtimeConfigScript } from "./lib/runtime-config";

const inter = Inter({
  subsets: ["latin"],
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-heading",
});

const unbounded = Unbounded({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-logo",
});

export const metadata: Metadata = {
  title: "AgentShield",
  description: "AI Reliability Testing Platform for AI Agents",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Render per request, so the config below comes from the environment the server is
  // running in now — not from whatever was set when the image was built.
  await connection();
  const config = readServerConfig();

  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: runtimeConfigScript(config) }} />
      </head>
      <body className={`${inter.className} ${fredoka.variable} ${unbounded.variable}`}>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
