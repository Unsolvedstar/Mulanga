// Paste your Supabase project details here (Supabase dashboard > Project Settings > API Keys).
// Use the "publishable" or "anon" key only. It is safe to publish because the database
// rules in supabase/schema.sql limit each woman to her own data.
// NEVER put the "secret" or "service_role" key in this file.
// While these are empty the app works on one device, without accounts.
const CONFIG = {
  supabaseUrl: 'https://yrphsncgiivrheehvzww.supabase.co',
  supabaseKey: 'sb_publishable_w9b4S-hoUFqXydGkyKeFew_QXrkp7XM',
  // Public half of the notification key pair (the private half is a Supabase secret). Empty = no notifications.
  vapidPublicKey: 'BPil_8-PZrY0ifJ64JVbut24eIN63RMIQGvaMR-cAdNV2D8ymyEExk0XF1oLbrRQ8odDP2QHOJF99YSO72XCT_0',
};
