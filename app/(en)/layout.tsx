import type { Viewport } from "next";
import { Document, metadataOf } from "@/components/document";

export const metadata = metadataOf("en");
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Document lang="en">{children}</Document>;
}
