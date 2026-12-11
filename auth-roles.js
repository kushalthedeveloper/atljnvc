const ATL_CONFIG = {
    SUPABASE_URL: 'https://vzhsptgkkucbjoioyuhn.supabase.co',
    SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6aHNwdGdra3VjYmpvaW95dWhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2OTQ5NzYsImV4cCI6MjExMjI3MDk3Nn0.7lF3C4qPqEADDyx8WinmIcgspt4AikT4osVjPjaKh60',
    BUCKET: 'atl-media'
};

window.atlSb = null;
window.atlUser = null;
window.atlProfile = null;
window.atlDb = {
    notices: [], photos: [], videos: [], incharge: null, facilitator: null,
    members: [], memberTypes: [
        { type_name: 'ATL Chairman', is_leader: true },
        { type_name: 'ATL Treasury', is_leader: true },
        { type_name: 'Group Leader', is_leader: true },
        { type_name: 'Student Member', is_leader: false }
    ],
    events: [], ideas: [], suggestions: [], followers: [],
    socialLinks: [
        { id: 'default-ig', platform: 'Instagram', handle_or_label: '@atlinnovators', url: 'https://www.instagram.com/atlinnovators/' },
        { id: 'default-yt', platform: 'YouTube', handle_or_label: 'ATL Innovators Channel', url: 'https://www.youtube.com/@atlinnovators' }
    ]
};

const ROLE_UI_THEMES = {
    guest: {
        label: 'Public Explorer',
        hero: 'linear-gradient(135deg, #0f172a 0%, #134e4a 55%, #0f766e 100%)',
        bar: '#0f172a', badgeBg: '#99f6e4', badgeText: '#115e59', pageBg: '#f8fafc',
        eyebrow: 'atlinnovators • PM SHRI JNV Chittoor, Andhra Pradesh',
        headline: 'Where Young Minds Build Real-World Prototypes.',
        subtext: 'Welcome to atlinnovators—the Atal Tinkering Lab & Innovative Hub of PM SHRI School Jawahar Navodaya Vidyalaya, Chittoor. Follow our page for reminders or share your ideas from anywhere in the world.',
        hint: 'Public View: Explore events, photos, videos, and submit ideas.'
    },
    student: {
        label: 'Student Innovator',
        hero: 'linear-gradient(135deg, #082f49 0%, #0369a1 55%, #0ea5e9 100%)',
        bar: '#0c4a6e', badgeBg: '#bae6fd', badgeText: '#0c4a6e', pageBg: '#f0f9ff',
        eyebrow: 'STUDENT MAKER WORKSPACE • PM SHRI JNV CHITTOOR',
        headline: 'Build, Test & Showcase Your ATL Prototypes.',
        subtext: 'Signed in as an ATL Student Innovator. Upload your lab build photos, join active hackathons and ideathons, and submit ideas to the Innovative Hub.',
        hint: 'Student Access: Upload project photos, join events & submit ideas.'
    },
    group_leader: {
        label: 'Squad / Group Leader',
        hero: 'linear-gradient(135deg, #1e1b4b 0%, #78350f 55%, #d97706 100%)',
        bar: '#1e1b4b', badgeBg: '#fde68a', badgeText: '#78350f', pageBg: '#fffbeb',
        eyebrow: 'SQUAD LEADER COMMAND • PM SHRI JNV CHITTOOR',
        headline: 'Lead Your Squad, Publish Events & Curate Demos.',
        subtext: 'Signed in with Group Leader privileges. Launch hackathons and ideathons, upload/manage team photos and videos, and add squad members.',
        hint: 'Leader Access: Manage events, upload/delete photos & videos, and add members.'
    },
    admin: {
        label: 'ATL Executive Admin',
        hero: 'linear-gradient(135deg, #090d16 0%, #3b0764 55%, #6d28d9 100%)',
        bar: '#1e1035', badgeBg: '#ddd6fe', badgeText: '#3b0764', pageBg: '#faf5ff',
        eyebrow: 'EXECUTIVE ADMIN CONTROL CENTER • PM SHRI JNV CHITTOOR',
        headline: 'Full Portal Governance, Roles & Live Operations.',
        subtext: 'Full Administrator access active. Manage ATL In-Charge & Facilitator profiles, create custom member types & logins, post official notices, manage followers, and control all media.',
        hint: 'Admin Access: Full control over notices, profiles, member types, logins, social links & media.'
    }
};

function usernameToAuthEmail(input) {
    const clean = input.trim().toLowerCase();
    if (clean.includes('@')) return clean;
    if (clean === 'mpunith678') return 'mpunith678@gmail.com';
    return `${clean.replace(/[^a-z0-9._-]/g, '')}@jnvchittoor.local`;
}

function getDisplayUsername(emailOrName) {
    if (!emailOrName) return 'member';
    return emailOrName.includes('@') ? emailOrName.split('@')[0] : emailOrName;
}

function closeModal(id) { document.getElementById(id)?.classList.add('hidden'); }
function show(id, flag) { document.getElementById(id)?.classList.toggle('hidden', !flag); }

function toast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(window._t);
    window._t = setTimeout(() => t.classList.add('hidden'), 3500);
}

function esc(s) {
    const map = {
        '\u0026': '\u0026amp;',
        '\u003C': '\u0026lt;',
        '\u003E': '\u0026gt;',
        '\u0022': '\u0026quot;',
        '\u0027': '\u0026#39;'
    };
    return String(s ?? '').replace(/[\u0026\u003C\u003E\u0022\u0027]/g, c => map[c]);
}

function openLoginModal() {
    document.getElementById('login-msg')?.classList.add('hidden');
    document.getElementById('login-modal')?.classList.remove('hidden');
}

function selectLoginTab(btn) {
    document.querySelectorAll('.role-tab').forEach(b => { b.classList.remove('active'); b.classList.add('text-slate-700'); });
    btn.classList.add('active');
    btn.classList.remove('text-slate-700');
}

async function submitLogin(e) {
    e.preventDefault();
    const msg = document.getElementById('login-msg');
    const btn = document.getElementById('login-btn');
    if (!window.atlSb) return;
    const rawUsername = document.getElementById('login-username').value.trim();
    const email = usernameToAuthEmail(rawUsername);
    const password = document.getElementById('login-password').value;
    msg.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    const { data, error } = await window.atlSb.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    btn.textContent = 'Sign In';
    if (error) {
        msg.textContent = error.message;
        msg.classList.remove('hidden');
        return;
    }
    window.atlUser = data.user;
    await loadProfile();
    closeModal('login-modal');
    toast(`Welcome, ${getDisplayUsername(rawUsername)}!`);
    if (typeof refreshData === 'function') await refreshData();
}

async function logoutUser() {
    if (window.atlSb) await window.atlSb.auth.signOut();
    window.atlUser = null;
    window.atlProfile = null;
    updateRoleUI();
    if (typeof renderAll === 'function') renderAll();
    toast('Logged out.');
}

async function loadProfile() {
    if (!window.atlSb || !window.atlUser) return;
    try {
        const { data } = await window.atlSb.from('profiles').select('*').eq('id', window.atlUser.id).maybeSingle();
        window.atlProfile = data || {
            id: window.atlUser.id,
            email: window.atlUser.email,
            full_name: window.atlUser.user_metadata?.full_name || getDisplayUsername(window.atlUser.email),
            role: window.atlUser.user_metadata?.role || 'student'
        };
    } catch (_e) {
        window.atlProfile = {
            id: window.atlUser.id,
            email: window.atlUser.email,
            full_name: getDisplayUsername(window.atlUser.email),
            role: window.atlUser.user_metadata?.role || 'student'
        };
    }
    updateRoleUI();
}

function getMatchedMemberRecord() {
    if (!window.atlUser || !window.atlDb.members.length) return null;
    const display = getDisplayUsername(window.atlUser.email).toLowerCase();
    const fullName = String(window.atlProfile?.full_name || '').toLowerCase();
    return window.atlDb.members.find(m =>
        (fullName && String(m.full_name || '').toLowerCase() === fullName) ||
        (display && String(m.atl_id || '').toLowerCase().replace(/[^a-z0-9]/g, '').includes(display.replace(/[^a-z0-9]/g, '')))
    ) || null;
}

function updateRoleUI() {
    const role = (window.atlUser && window.atlProfile?.role) ? window.atlProfile.role : 'guest';
    const logged = role !== 'guest';
    const theme = ROLE_UI_THEMES[role] || ROLE_UI_THEMES.guest;
    const memberRec = logged ? getMatchedMemberRecord() : null;
    const customType = memberRec?.member_type || null;

    document.body.style.backgroundColor = theme.pageBg;
    const heroSec = document.getElementById('home');
    if (heroSec) {
        heroSec.style.background = theme.hero;
        const eyebrowEl = heroSec.querySelector('span');
        const h2El = heroSec.querySelector('h2');
        const pEl = heroSec.querySelector('p');
        if (eyebrowEl) eyebrowEl.textContent = customType ? `${customType.toUpperCase()} INTERFACE • PM SHRI JNV CHITTOOR` : theme.eyebrow;
        if (h2El) h2El.textContent = customType ? `Welcome, ${window.atlProfile?.full_name || getDisplayUsername(window.atlUser?.email)} (${customType})` : theme.headline;
        if (pEl) pEl.textContent = theme.subtext;
    }

    document.getElementById('open-login-btn')?.classList.toggle('hidden', logged);
    document.getElementById('logout-btn')?.classList.toggle('hidden', !logged);
    document.getElementById('user-pill')?.classList.toggle('hidden', !logged);
    document.getElementById('user-pill')?.classList.toggle('flex', logged);

    const bar = document.getElementById('workspace-bar');
    if (bar) {
        bar.classList.toggle('hidden', !logged);
        bar.style.backgroundColor = theme.bar;
    }

    if (logged) {
        const displayUser = getDisplayUsername(window.atlUser.email);
        document.getElementById('nav-user-label').textContent = `${displayUser} (${customType || role})`;
        const badge = document.getElementById('role-badge');
        if (badge) {
            badge.textContent = customType ? `${customType} • ${theme.label}` : theme.label;
            badge.style.backgroundColor = theme.badgeBg;
            badge.style.color = theme.badgeText;
        }
        const hintEl = document.getElementById('role-hint');
        if (hintEl) hintEl.textContent = theme.hint;
    }

    const isAdmin = role === 'admin';
    const isLeaderOrAdmin = role === 'admin' || role === 'group_leader';
    ['act-event', 'sec-event-btn', 'act-video', 'sec-video-btn', 'act-member', 'th-actions'].forEach(id => show(id, isLeaderOrAdmin));
    ['act-type', 'sec-type-btn', 'act-incharge', 'sec-incharge-btn', 'act-facilitator', 'sec-facilitator-btn', 'act-notice', 'act-social', 'sec-social-btn', 'admin-followers-box'].forEach(id => show(id, isAdmin));
}

async function initAuthAndData() {
    window.atlSb = window.supabase.createClient(ATL_CONFIG.SUPABASE_URL, ATL_CONFIG.SUPABASE_ANON_KEY);
    const { data: sessionData } = await window.atlSb.auth.getSession();
    if (sessionData?.session?.user) {
        window.atlUser = sessionData.session.user;
        await loadProfile();
    } else {
        updateRoleUI();
    }
    window.atlSb.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user) {
            window.atlUser = session.user;
            await loadProfile();
        } else {
            window.atlUser = null;
            window.atlProfile = null;
            updateRoleUI();
        }
    });
    if (typeof refreshData === 'function') await refreshData();
    if (new URLSearchParams(window.location.search).get('login') === '1' && !window.atlUser) openLoginModal();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAuthAndData);
else initAuthAndData();
