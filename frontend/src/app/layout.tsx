import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SKETU | Aetheria Technologies",
  description: "Blue-collar industrial recruitment across 22 Indian languages",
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
