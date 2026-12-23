"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authController } from "@/modules/auth/controllers/auth-controller";
import { clearClientCache } from "@/lib/cache/client-cache";

export function useAuthActions() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function login(values, redirectTo = "/dashboard") {
    setIsSubmitting(true);
    const result = await authController.handleLogin(values);
    setIsSubmitting(false);

    if (!result.ok) {
      return result;
    }

    clearClientCache();
    toast.success("Welcome back to SD-Journal");
    router.push(redirectTo);
    router.refresh();
    return result;
  }

  async function register(values) {
    setIsSubmitting(true);
    const result = await authController.handleRegister(values);
    setIsSubmitting(false);

    if (!result.ok) {
      return result;
    }

    if (result.hasSession) {
      toast.success("Account created! Welcome to SD-Journal.");
      router.push("/dashboard");
      router.refresh();
    } else {
      toast.success("Account created! Please sign in.");
      router.push("/login");
    }

    return result;
  }

  async function logout() {
    setIsSubmitting(true);
    const result = await authController.handleLogout();
    setIsSubmitting(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    clearClientCache();
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  return {
    isSubmitting,
    login,
    register,
    logout,
  };
}
