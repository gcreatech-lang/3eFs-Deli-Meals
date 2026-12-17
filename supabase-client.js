(() => {
  const config = window.DELI_SUPABASE_CONFIG;
  if (!config || !config.url || !config.anonKey) {
    window.deliSupabase = null;
    window.deliSupabaseError = "Supabase is not configured. Add the project URL and public anon key to supabase-config.js.";
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    window.deliSupabase = null;
    window.deliSupabaseError = "The Supabase client could not be loaded. Check your connection and try again.";
    return;
  }

  try {
    window.deliSupabase = window.supabase.createClient(config.url, config.anonKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true
      }
    });
    window.deliSupabaseError = "";
  } catch (error) {
    console.error("Supabase client initialization failed:", error);
    window.deliSupabase = null;
    window.deliSupabaseError = "Supabase could not be initialized. Check supabase-config.js.";
  }
})();
