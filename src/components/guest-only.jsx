"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui";
import { useAuth } from "@/lib/client";

function homeForRole(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "MERCHANT") return "/merchant";
  return "/profile";
}

export function GuestOnly({ children, redirectRole }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  const destination = user && (!redirectRole || user.role === redirectRole) ? homeForRole(user.role) : null;

  useEffect(() => {
    if (!loading && destination) router.replace(destination);
  }, [loading, router, destination]);

  if (loading || destination) return <div className="flex min-h-dvh items-center justify-center bg-paper"><PageLoader /></div>;
  return children;
}
