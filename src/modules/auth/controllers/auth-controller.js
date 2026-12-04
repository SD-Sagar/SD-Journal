import {
  loginSchema,
  registerSchema,
} from "@/modules/auth/validations/auth-schema";
import { authService } from "@/modules/auth/services/auth-service";

export const authController = {
  async handleRegister(input) {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return {
        ok: false,
        error: firstIssue?.message || "Invalid registration fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    try {
      const data = await authService.register(parsed.data);
      return {
        ok: true,
        hasSession: Boolean(data.session),
        user: data.user,
      };
    } catch (error) {
      return {
        ok: false,
        error: error.message || "Registration failed.",
      };
    }
  },

  async handleLogin(input) {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return {
        ok: false,
        error: firstIssue?.message || "Invalid login credentials.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    try {
      const data = await authService.login(parsed.data);
      return {
        ok: true,
        user: data.user,
      };
    } catch (error) {
      return {
        ok: false,
        error: error.message || "Sign in failed.",
      };
    }
  },

  async handleLogout() {
    try {
      await authService.logout();
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error.message || "Logout failed.",
      };
    }
  },
};
