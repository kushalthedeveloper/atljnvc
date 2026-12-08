// supabase-config.js
// Dedicated Supabase connection configuration for PM SHRI JNV Chittoor ATL

window.SUPABASE_CONFIG = {
    URL: 'https://vzhsptgkkucbjoioyuhn.supabase.co',
    ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6aHNwdGdra3VjYmpvaW95dWhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2OTQ5NzYsImV4cCI6MjExMjI3MDk3Nn0.7lF3C4qPqEADDyx8WinmIcgspt4AikT4osVjPjaKh60',
    STORAGE_BUCKET: 'atl-media'
};

// Initialize and export global Supabase client
window.supabaseClient = window.supabase.createClient(
    window.SUPABASE_CONFIG.URL,
    window.SUPABASE_CONFIG.ANON_KEY
);
