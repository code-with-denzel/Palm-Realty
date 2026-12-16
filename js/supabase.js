/* PAM REALTY — Supabase browser client */
(() => {
  'use strict';

  // The publishable key is designed for browser use. Keep secret/service-role keys server-side.
  const SUPABASE_URL = 'https://rflhgvdlpkujnulifxhm.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wypqk3cSmIfVo2qVScVkug_ttv7rzuZ';

  if (!window.supabase?.createClient) {
    console.error('Pam Realty: Supabase library did not load.');
    return;
  }

  // Avoid creating multiple clients if this file is included more than once.
  if (!window.supabaseClient) {
    window.supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  }
})();
