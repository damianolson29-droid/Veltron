
"use strict";

// ========================================
// VELTRON — SUPABASE CLIENT
// Demo balances only — no real cryptocurrency sent
// ========================================

const SUPABASE_URL =
  "https://wshaawtihwvcykgtjmqx.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_4W57euj_UkCrb3GfzG89-g_-eG7D1lp";

// Check that Supabase JS loaded first.
if (!window.supabase) {
  throw new Error(
    "Supabase library missing. Load supabase-js before supabase.js."
  );
}

// Create one shared client.
window.veltronSupabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

// ========================================
// VELTRON API
// ========================================

window.veltron = {
  client: window.veltronSupabase,

  // Get the currently logged-in user.
  async getCurrentUser() {
    const { data, error } =
      await this.client.auth.getSession();

    if (error) throw error;

    const user = data.session?.user;

    if (!user) {
      throw new Error(
        "Please log in to your VELTRON account."
      );
    }

    if (user.is_anonymous) {
      throw new Error(
        "Please log in with your email and password."
      );
    }

    return user;
  },

  // Register a new account.
  async signUp(email, password, fullName = "") {
    const { data, error } =
      await this.client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim()
          }
        }
      });

    if (error) throw error;

    return data;
  },

  // Sign in.
  async signIn(email, password) {
    const { data, error } =
      await this.client.auth.signInWithPassword({
        email: email.trim(),
        password
      });

    if (error) throw error;

    if (!data.user) {
      throw new Error("Login did not return a user.");
    }

    if (data.user.is_anonymous) {
      throw new Error(
        "Please use an email/password account."
      );
    }

    return data.user;
  },

  // Sign out.
  async signOut() {
    const { error } =
      await this.client.auth.signOut();

    if (error) throw error;
  },

  // Load the user's balances.
  async getBalances() {
    const user = await this.getCurrentUser();

    const { data, error } = await this.client
      .from("veltron_balances")
      .select("asset, balance")
      .eq("user_id", user.id)
      .order("asset", { ascending: true });

    if (error) throw error;

    console.log("VELTRON authenticated user:", user.id);
    console.log("VELTRON balance rows:", data?.length ?? 0);

    return data ?? [];
  },

  // Load transaction history.
  async getTransactions() {
    const user = await this.getCurrentUser();

    const { data, error } = await this.client
      .from("veltron_transactions")
      .select(
        "id, asset, amount, transaction_type, status, created_at, description"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return (data ?? []).map((item) => ({
      ...item,
      type:
        item.transaction_type === "demo_credit"
          ? "account_funded"
          : item.transaction_type === "withdrawal_request"
            ? "withdrawal"
            : item.transaction_type,
      funding_method: ""
    }));
  },

  // Submit a demo withdrawal request.
  async requestWithdrawal({
    asset,
    amount,
    destination
  }) {
    await this.getCurrentUser();

    const supportedAssets = ["BTC", "ETH", "USDT", "USD"];

    if (!supportedAssets.includes(asset)) {
      throw new Error("Unsupported asset.");
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Enter a valid withdrawal amount.");
    }

    if (
      typeof destination !== "string" ||
      destination.trim().length < 6
    ) {
      throw new Error(
        "Enter a valid live destination."
      );
    }

    const { data, error } = await this.client.rpc(
      "veltron_request_withdrawal",
      {
        p_asset: asset,
        p_amount: amount,
        p_destination: destination.trim()
      }
    );

    if (error) throw error;

    return data;
  }
};
