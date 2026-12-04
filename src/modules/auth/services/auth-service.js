import { createClient } from "@/lib/supabase/client";

/**
 * Auth data-access & session operations via Supabase Auth.
 */
export const authService = {
  async register({ name, email, password }) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    // Ensure profile row exists if session was immediately established
    if (data.user && data.session) {
      await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          full_name: name,
          email,
        },
        { onConflict: "id" }
      );
    }

    return data;
  },

  async login({ email, password }) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    return data;
  },

  async logout() {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
  },
};
