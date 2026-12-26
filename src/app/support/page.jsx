"use client";
import { CustomerShell } from "@/components/nav";
import { CustomerDisputes } from "@/components/disputes";
export default function SupportPage() {
  return <CustomerShell><main className="container-app max-w-2xl py-6"><CustomerDisputes /></main></CustomerShell>;
}
