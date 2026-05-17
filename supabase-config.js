(function () {
  // Fill these in on the deployed site to enable cross-device sync.
  // The anon key is safe to use in browser code when Supabase RLS policies are set correctly.
  window.CALAPPT_SUPABASE_CONFIG = window.CALAPPT_SUPABASE_CONFIG || {
    url: "",
    anonKey: "",
    table: "calappt_sync",
    syncId: "",
    syncIdColumn: ""
  };
})();
