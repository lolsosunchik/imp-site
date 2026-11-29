// supabase.js — клиент + общие функции авторизации
const SUPABASE_URL = 'https://cmdycdctlgrivygosfxi.supabase.co';   // <-- заменить на Project URL из настроек API
const SUPABASE_ANON_KEY = 'sb_publishable_itKmwdR5QK4PJXQ8q0GejA_1Iwse5ZH';               // <-- заменить на anon public key

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function currentUser() {
  const { data } = await sb.auth.getUser();
  return data.user || null;
}

// Выход
async function logout() {
  await sb.auth.signOut();
  location.href = 'index.html';
}