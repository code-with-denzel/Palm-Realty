
// PAM REALTY - SUPABASE CONNECTION

const SUPABASE_URL = "https://rflhgvdlpkujnulifxhm.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_wypqk3cSmIfVo2qVScVkug_ttv7rzuZ";

// Initialise Supabase
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// Expose the client to the site scripts. The publishable key is intended for browser use.
window.supabaseClient = supabaseClient;

console.log("Pam Realty: Supabase connected!");
