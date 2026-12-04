import { Suspense } from "react";
import { LoginForm } from "@/modules/auth/components/login-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Sign In — SD-Journal",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[420px] w-full max-w-md rounded-2xl" />}>
      <LoginForm />
    </Suspense>
  );
}
