// supabase.js
const SUPABASE_URL = 'https://cmdycdctlgrivygosfxi.supabase.co';   
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNtZHljZGN0bGdyaXZ5Z29zZnhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NjA2MTEsImV4cCI6MjExMTUzNjYxMX0.JcVQCHt7Jfkw_XuhDgBanrndnhmtO0WeWXmcurHvKJ8'; // Ваш длинный ключ

// Обычный клиент
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function currentUser() {
  const { data } = await sb.auth.getUser();
  return data.user || null;
}

async function logout() {
  await sb.auth.signOut();
  location.href = 'index.html';
}
