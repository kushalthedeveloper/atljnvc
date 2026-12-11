const ATL_CONFIG = {
    SUPABASE_URL: 'https://vzhsptgkkucbjoioyuhn.supabase.co',
    SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6aHNwdGdra3VjYmpvaW95dWhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2OTQ5NzYsImV4cCI6MjExMjI3MDk3Nn0.7lF3C4qPqEADDyx8WinmIcgspt4AikT4osVjPjaKh60',
    BUCKET: 'atl-media'
};

let sb = null;
let user = null;
let profile = null;
let photoFilter = 'All';
let eventFilter = 'All';

const ROLE_UI_THEMES = {
    guest: {
        label: 'Public Explorer',
        heroGradient: 'linear-gradient(135deg, #0f172a 0%, #134e4a 55%, #0f766e 100%)',
        barBg: '#0f172a',
        badgeBg: '#99f6e4',
        badgeText: '#115e59',
        pageBg: '#f8fafc',
        eyebrow: 'atlinnovators • PM SHRI JNV Chittoor, Andhra Pradesh',
        headline: 'Where Young Minds Build Real-World Prototypes.',
        subtext: 'Welcome to atlinnovators—the Atal Tinkering Lab & Innovative Hub of PM SHRI School Jawahar Navodaya Vidyalaya, Chittoor. Follow our page for reminders or share your ideas from anywhere in the world.',
        hint: 'Public View: Explore events, photos, videos, and submit ideas.'
    },
    student: {
        label: 'Student Innovator',
        heroGradient: 'linear-gradient(135deg, #082f49 0%, #0369a1 55%, #0ea5e9 100%)',
        barBg: '#0c4a6e',
        badgeBg: '#bae6fd',
        badgeText: '#0c4a6e',
        pageBg: '#f0f9ff',
        eyebrow: 'STUDENT MAKER WORKSPACE • PM SHRI JNV CHITTOOR',
        headline: 'Build, Test & Showcase Your ATL Prototypes.',
        subtext: 'You are signed in as an ATL Student Innovator. Upload your lab build photos, join active hackathons and ideathons, and publish prototype concepts to the Innovative Hub.',
        hint: 'Student Access: Upload project photos, join hackathons/ideathons & submit ideas.'
    },
    group_leader: {
        label: 'Squad / Group Leader',
        heroGradient: 'linear-gradient(135deg, #1e1b4b 0%, #78350f 55%, #d97706 100%)',
        barBg: '#1e1b4b',
        badgeBg: '#fde68a',
        badgeText: '#78350f',
        pageBg: '#fffbeb',
        eyebrow: 'SQUAD LEADER COMMAND • PM SHRI JNV CHITTOOR',
        headline: 'Lead Your Squad, Publish Events & Curate Demos.',
        subtext: 'You are signed in with Group Leader privileges. Launch hackathons and ideathons, upload/manage team photos and videos, and onboard squad members.',
        hint: 'Leader Access: Manage events, upload/delete photos & videos, and add squad members.'
    },
    admin: {
        label: 'ATL Executive Admin',
        heroGradient: 'linear-gradient(135deg, #090d16 0%, #3b0764 55%, #6d28d9 100%)',
        barBg: '#1e1035',
        badgeBg: '#ddd6fe',
        badgeText: '#3b0764',
        pageBg: '#faf5ff',
        eyebrow: 'EXECUTIVE ADMIN CONTROL CENTER • PM SHRI JNV CHITTOOR',
        headline: 'Full Portal Governance, Roles & Live Operations.',
        subtext: 'Full Administrator access active. Manage ATL In-Charge & Facilitator profiles, create custom member types & logins, post official notices, manage followers, and control all media.',
        hint: 'Admin Access: Full control over notices, faculty profiles, custom member types, logins, social pages & media.'
    }
};

const DEFAULT_TYPES = [
    { type_name: 'ATL Chairman', is_leader: true },
    { type_name: 'ATL Treasury', is_leader: true },
    { type_name: 'Group Leader', is_leader: true },
    { type_name: 'Student Member', is_leader: false }
];

const DEFAULT_SOCIALS = [
    { id: 'default-ig', platform: 'Instagram', handle_or_label: '@atlinnovators', url: 'https://www.instagram.com/atlinnovators/' },
    { id: 'default-yt', platform: 'YouTube', handle_or_label: 'ATL Innovators Channel', url: 'https://www.youtube.com/@atlinnovators' }
];

const db = {
    notices: [], photos: [], videos: [], incharge: null, facilitator: null,
    members: [], memberTypes: [...DEFAULT_TYPES], events: [], ideas: [],
    suggestions: [], followers: [], socialLinks: [...DEFAULT_SOCIALS]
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

async function boot() {
    try {
        sb = window.supabase.createClient(ATL_CONFIG.SUPABASE_URL, ATL_CONFIG.SUPABASE_ANON_KEY);
        const { data: sessionData, error: sessionErr } = await sb.auth.getSession();
        if (sessionErr) throw sessionErr;
        if (sessionData?.session?.user) {
            user = sessionData.session.user;
            await loadProfile();
        } else {
            updateRoleUI();
        }
        sb.auth.onAuthStateChange(async (_event, session) => {
            if (session?.user) {
                user = session.user;
                await loadProfile();
            } else {
                user = null;
                profile = null;
                updateRoleUI();
            }
        });
        await refreshData();
    } catch (err) {
        console.error('Boot error:', err);
        updateRoleUI();
        renderAll(true);
    } finally {
        if (new URLSearchParams(window.location.search).get('login') === '1' && !user) openLoginModal();
    }
}

async function loadProfile() {
    if (!sb || !user) return;
    try {
        const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
        profile = data || {
            id: user.id,
            email: user.email,
            full_name: user.user_metadata?.full_name || getDisplayUsername(user.email),
            role: user.user_metadata?.role || 'student'
        };
    } catch (_e) {
        profile = {
            id: user.id,
            email: user.email,
            full_name: getDisplayUsername(user.email),
            role: user.user_metadata?.role || 'student'
        };
    }
    updateRoleUI();
}

async function refreshData() {
    if (!sb) return;
    const [n, p, v, rolesRes, m, mt, ev, hub, fol, soc] = await Promise.all([
        sb.from('notices').select('*').order('created_at', { ascending: false }),
        sb.from('photos').select('*').order('created_at', { ascending: false }),
        sb.from('videos').select('*').order('created_at', { ascending: false }),
        sb.from('instructor').select('*').in('id', [1, 2]),
        sb.from('members').select('*').order('created_at', { ascending: true }),
        sb.from('member_types').select('*').order('created_at', { ascending: true }),
        sb.from('atl_events').select('*').order('created_at', { ascending: false }),
        sb.from('ideas_suggestions').select('*').order('created_at', { ascending: false }),
        sb.from('atl_followers').select('*').order('created_at', { ascending: false }),
        sb.from('social_links').select('*').order('sort_order', { ascending: true })
    ]);

    db.notices = n.data || [];
    db.photos = p.data || [];
    db.videos = v.data || [];
    const roleRows = rolesRes.data || [];
    db.incharge = roleRows.find(r => Number(r.id) === 1) || null;
    db.facilitator = roleRows.find(r => Number(r.id) === 2) || null;
    db.members = m.data || [];
    db.memberTypes = (mt.data && mt.data.length) ? mt.data : [...DEFAULT_TYPES];
    db.events = ev.data || [];
    db.followers = fol.data || [];
    db.socialLinks = (soc.data && soc.data.length) ? soc.data : [...DEFAULT_SOCIALS];
    const allHub = hub.data || [];
    db.ideas = allHub.filter(x => x.kind === 'idea');
    db.suggestions = allHub.filter(x => x.kind === 'suggestion');

    syncMemberTypeDropdowns();
    updateRoleUI();
    renderAll(!!n.error);
}

function getMatchedMemberRecord() {
    if (!user || !db.members.length) return null;
    const display = getDisplayUsername(user.email).toLowerCase();
    const fullName = String(profile?.full_name || '').toLowerCase();
    return db.members.find(m =>
        (fullName && String(m.full_name || '').toLowerCase() === fullName) ||
        (display && String(m.atl_id || '').toLowerCase().replace(/[^a-z0-9]/g, '').includes(display.replace(/[^a-z0-9]/g, '')))
    ) || null;
}

function syncMemberTypeDropdowns() {
    const mTypeSelect = document.getElementById('m-type');
    const filterSelect = document.getElementById('type-filter-select');
    const names = db.memberTypes.map(t => t.type_name);
    if (mTypeSelect) mTypeSelect.innerHTML = names.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
    if (filterSelect) filterSelect.innerHTML = `<option value="All">All Member Types</option>` + names.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
}

function openLoginModal() {
    document.getElementById('login-msg')?.classList.add('hidden');
    document.getElementById('login-modal')?.classList.remove('hidden');
}

function selectLoginTab(btn) {
    document.querySelectorAll('.role-tab').forEach(b => {
        b.classList.remove('active');
        b.classList.add('text-slate-700');
    });
    btn.classList.add('active');
    btn.classList.remove('text-slate-700');
}

async function submitLogin(e) {
    e.preventDefault();
    const msg = document.getElementById('login-msg');
    const btn = document.getElementById('login-btn');
    if (!sb) return;
    const rawUsername = document.getElementById('login-username').value.trim();
    const email = usernameToAuthEmail(rawUsername);
    const password = document.getElementById('login-password').value;
    msg.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    btn.textContent = 'Sign In';
    if (error) {
        msg.textContent = error.message;
        msg.classList.remove('hidden');
        return;
    }
    user = data.user;
    await loadProfile();
    closeModal('login-modal');
    toast(`Welcome, ${getDisplayUsername(rawUsername)}!`);
    await refreshData();
}

async function logoutUser() {
    if (sb) await sb.auth.signOut();
    user = null;
    profile = null;
    updateRoleUI();
    renderAll();
    toast('Logged out.');
}

function updateRoleUI() {
    const role = (user && profile?.role) ? profile.role : 'guest';
    const logged = role !== 'guest';
    const theme = ROLE_UI_THEMES[role] || ROLE_UI_THEMES.guest;
    const memberRec = logged ? getMatchedMemberRecord() : null;
    const customType = memberRec?.member_type || null;

    // Apply role-specific page & hero styling so every login has a distinct UI
    document.body.style.backgroundColor = theme.pageBg;
    const heroSec = document.getElementById('home');
    if (heroSec) {
        heroSec.style.background = theme.heroGradient;
        const eyebrowEl = heroSec.querySelector('span');
        const h2El = heroSec.querySelector('h2');
        const pEl = heroSec.querySelector('p');
        if (eyebrowEl) eyebrowEl.textContent = customType ? `${customType.toUpperCase()} INTERFACE • PM SHRI JNV CHITTOOR` : theme.eyebrow;
        if (h2El) h2El.textContent = customType ? `Welcome, ${profile?.full_name || getDisplayUsername(user?.email)} (${customType})` : theme.headline;
        if (pEl) pEl.textContent = theme.subtext;
    }

    document.getElementById('open-login-btn')?.classList.toggle('hidden', logged);
    document.getElementById('logout-btn')?.classList.toggle('hidden', !logged);
    document.getElementById('user-pill')?.classList.toggle('hidden', !logged);
    document.getElementById('user-pill')?.classList.toggle('flex', logged);

    const workspaceBar = document.getElementById('workspace-bar');
    if (workspaceBar) {
        workspaceBar.classList.toggle('hidden', !logged);
        workspaceBar.style.backgroundColor = theme.barBg;
    }

    if (logged) {
        const displayUser = getDisplayUsername(user.email);
        const roleLabel = customType ? `${customType} • ${theme.label}` : theme.label;
        document.getElementById('nav-user-label').textContent = `${displayUser} (${customType || role})`;
        const badge = document.getElementById('role-badge');
        if (badge) {
            badge.textContent = roleLabel;
            badge.style.backgroundColor = theme.badgeBg;
            badge.style.color = theme.badgeText;
        }
        const hintEl = document.getElementById('role-hint');
        if (hintEl) hintEl.textContent = theme.hint;
    }

    const isAdmin = role === 'admin';
    const isLeaderOrAdmin = role === 'admin' || role === 'group_leader';

    // Leader + Admin controls
    ['act-event', 'sec-event-btn', 'act-video', 'sec-video-btn', 'act-member', 'th-actions'].forEach(id => show(id, isLeaderOrAdmin));

    // Admin-only controls
    [
        'act-type', 'sec-type-btn', 'act-incharge', 'sec-incharge-btn',
        'act-facilitator', 'sec-facilitator-btn', 'act-notice',
        'act-social', 'sec-social-btn', 'admin-followers-box'
    ].forEach(id => show(id, isAdmin));
}

function renderAll(skipNotices = false) {
    document.getElementById('count-followers').textContent = db.followers.length;
    document.getElementById('follower-badge-count').textContent = db.followers.length;
    document.getElementById('count-events').textContent = db.events.length;
    document.getElementById('count-photos').textContent = db.photos.length;
    document.getElementById('count-ideas').textContent = db.ideas.length;
    if (!skipNotices) renderNotices();
    renderFollowers();
    renderSocialLinks();
    renderEvents();
    renderPhotos();
    renderVideos();
    renderIdeas();
    renderSuggestions();
    renderRoleCard('incharge-box', db.incharge, 'ATL In-Charge', 'incharge');
    renderRoleCard('facilitator-box', db.facilitator, 'ATL Facilitator', 'facilitator');
    renderLeaders();
    renderMembers();
}

async function submitFollow(e) {
    e.preventDefault();
    const { error } = await sb.from('atl_followers').upsert({
        name: document.getElementById('fol-name').value.trim(),
        email: document.getElementById('fol-email').value.trim().toLowerCase(),
        notify_events: document.getElementById('fol-events').checked,
        notify_photos: document.getElementById('fol-photos').checked,
        notify_ideas: document.getElementById('fol-ideas').checked
    }, { onConflict: 'email' });
    if (error) return toast(error.message);
    e.target.reset();
    toast('Following atlinnovators for reminders!');
    await refreshData();
}

function enableBrowserReminders() {
    if (!('Notification' in window)) return toast('Notifications not supported.');
    Notification.requestPermission().then(p => toast(p === 'granted' ? 'Browser reminders enabled!' : 'Allow notifications in browser settings.'));
}

function renderFollowers() {
    const box = document.getElementById('followers-list');
    if (box) box.innerHTML = db.followers.length ? db.followers.map(f => `<div class="py-1.5 flex justify-between"><span>${esc(f.name || 'Follower')}</span><span class="text-slate-500">${esc(f.email)}</span></div>`).join('') : '<p class="py-2 text-slate-400">No followers yet.</p>';
}

function buildSocialUrl(platform, handleOrUrl, explicitUrl) {
    if (explicitUrl) return explicitUrl;
    const clean = (handleOrUrl || '').trim().replace(/^@/, '');
    if (platform.toLowerCase().includes('insta')) return `https://www.instagram.com/${encodeURIComponent(clean)}/`;
    if (platform.toLowerCase().includes('yt') || platform.toLowerCase().includes('youtube')) return clean.startsWith('http') ? clean : `https://www.youtube.com/@${encodeURIComponent(clean)}`;
    return clean.startsWith('http') ? clean : `https://${clean}`;
}

function renderSocialLinks() {
    const grid = document.getElementById('social-links-grid');
    const isAdmin = profile?.role === 'admin';
    if (!grid) return;
    grid.innerHTML = db.socialLinks.map(s => {
        const isDbRow = !String(s.id).startsWith('default-');
        return `<div class="bg-slate-900/90 border border-teal-700/50 rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div class="flex items-start justify-between gap-2">
                <div><span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-teal-500/20 text-teal-300">${esc(s.platform)}</span><h4 class="font-bold text-white text-base mt-2">${esc(s.handle_or_label)}</h4></div>
                ${isAdmin && isDbRow ? `<button type="button" onclick="deleteSocialLink('${s.id}')" class="text-xs text-rose-400 font-bold">Remove</button>` : ''}
            </div>
            <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-xl">Follow ${esc(s.platform)}</a>
                ${isAdmin ? `<button type="button" onclick="prefillSocialForm('${esc(s.platform)}', '${esc(s.handle_or_label)}', '${esc(s.url)}')" class="text-[11px] text-teal-300 font-bold">Edit</button>` : ''}
            </div>
        </div>`;
    }).join('');
}

function openSocialModal() {
    document.getElementById('soc-platform').value = 'Instagram';
    const ig = db.socialLinks.find(x => x.platform.toLowerCase().includes('insta'));
    document.getElementById('soc-handle').value = ig?.handle_or_label || '@atlinnovators';
    document.getElementById('soc-url').value = ig?.url || 'https://www.instagram.com/atlinnovators/';
    renderAdminSocialList();
    document.getElementById('social-modal').classList.remove('hidden');
}

function prefillSocialForm(platform, handle, url) {
    openSocialModal();
    document.getElementById('soc-platform').value = platform;
    document.getElementById('soc-handle').value = handle;
    document.getElementById('soc-url').value = url;
}

function renderAdminSocialList() {
    const list = document.getElementById('admin-social-list');
    if (list) list.innerHTML = db.socialLinks.map(s => `<div class="flex justify-between bg-slate-50 border rounded-xl px-3 py-2 text-xs"><span><strong>${esc(s.platform)}:</strong> ${esc(s.handle_or_label)}</span><button type="button" onclick="prefillSocialForm('${esc(s.platform)}', '${esc(s.handle_or_label)}', '${esc(s.url)}')" class="text-indigo-600 font-bold">Edit</button></div>`).join('');
}

async function submitSocialLink(e) {
    e.preventDefault();
    const platform = document.getElementById('soc-platform').value.trim();
    const handle = document.getElementById('soc-handle').value.trim();
    const finalUrl = buildSocialUrl(platform, handle, document.getElementById('soc-url').value.trim());
    const existing = db.socialLinks.find(x => !String(x.id).startsWith('default-') && x.platform.toLowerCase() === platform.toLowerCase());
    const { error } = existing
        ? await sb.from('social_links').update({ handle_or_label: handle, url: finalUrl }).eq('id', existing.id)
        : await sb.from('social_links').insert([{ platform, handle_or_label: handle, url: finalUrl, sort_order: db.socialLinks.length + 1 }]);
    if (error) return toast(error.message);
    toast('Follow link saved!');
    await refreshData();
    renderAdminSocialList();
}

async function deleteSocialLink(id) {
    await sb.from('social_links').delete().eq('id', id);
    toast('Removed.');
    await refreshData();
    renderAdminSocialList();
}

function setEventFilter(type, btn) {
    eventFilter = type;
    document.querySelectorAll('.ev-pill').forEach(b => {
        b.classList.remove('active');
        b.classList.add('text-slate-600');
    });
    btn.classList.add('active');
    btn.classList.remove('text-slate-600');
    renderEvents();
}

function renderEvents() {
    const grid = document.getElementById('events-grid');
    const canManage = profile?.role === 'admin' || profile?.role === 'group_leader';
    const items = eventFilter === 'All' ? db.events : db.events.filter(e => e.event_type === eventFilter);
    grid.innerHTML = items.length ? items.map(ev => `<div class="glass-card p-6 flex flex-col justify-between"><div><div class="flex justify-between"><span class="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">${esc(ev.event_type)}</span>${canManage ? `<button type="button" onclick="deleteEvent('${ev.id}')" class="text-xs text-rose-600 font-bold">Delete</button>` : ''}</div><h3 class="font-extrabold text-slate-900 text-lg mt-3">${esc(ev.title)}</h3><p class="text-xs text-slate-600 mt-1.5">${esc(ev.description)}</p></div><div class="mt-4 pt-3 border-t text-xs text-slate-500 flex justify-between"><span>${esc(ev.event_date)} • ${esc(ev.venue_or_mode)}</span>${ev.link_url ? `<a href="${esc(ev.link_url)}" target="_blank" rel="noopener noreferrer" class="font-bold text-teal-700">Open</a>` : ''}</div></div>`).join('') : '<div class="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed text-xs text-slate-500">No events posted yet.</div>';
}

function openEventModal() { document.getElementById('event-modal').classList.remove('hidden'); }

async function submitEvent(e) {
    e.preventDefault();
    const { error } = await sb.from('atl_events').insert([{
        event_type: document.getElementById('ev-type').value,
        title: document.getElementById('ev-title').value.trim(),
        event_date: document.getElementById('ev-date').value.trim(),
        venue_or_mode: document.getElementById('ev-venue').value.trim(),
        link_url: document.getElementById('ev-link').value.trim() || null,
        description: document.getElementById('ev-desc').value.trim()
    }]);
    if (error) return toast(error.message);
    closeModal('event-modal');
    toast('Event published!');
    await refreshData();
}

async function deleteEvent(id) {
    await sb.from('atl_events').delete().eq('id', id);
    toast('Deleted.');
    await refreshData();
}

function openTypeModal() {
    document.getElementById('existing-types-chips').innerHTML = db.memberTypes.map(t => `<span class="text-[11px] font-bold bg-slate-100 px-2.5 py-1 rounded-lg">${esc(t.type_name)}</span>`).join('');
    document.getElementById('type-modal').classList.remove('hidden');
}

async function submitMemberType(e) {
    e.preventDefault();
    const typeName = document.getElementById('mt-name').value.trim();
    const { error } = await sb.from('member_types').insert([{
        type_name: typeName,
        is_leader: document.getElementById('mt-leader').checked
    }]);
    if (error) return toast(error.message);
    closeModal('type-modal');
    toast(`Added "${typeName}"!`);
    await refreshData();
}

function renderIdeas() {
    const wall = document.getElementById('ideas-wall');
    const isAdmin = profile?.role === 'admin';
    wall.innerHTML = db.ideas.length ? db.ideas.map(item => `<div class="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 flex flex-col justify-between"><div><div class="flex justify-between"><span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-amber-400/20 text-amber-300">${esc(item.category || 'Innovation')}</span>${isAdmin ? `<button type="button" onclick="deleteHubItem('${item.id}')" class="text-[11px] text-rose-400 font-bold">Delete</button>` : ''}</div><h4 class="font-bold text-white text-base mt-2">${esc(item.title)}</h4><p class="text-xs text-slate-300 mt-1.5">${esc(item.details)}</p></div><div class="mt-4 pt-3 border-t border-slate-700 text-[11px] text-teal-300 flex justify-between"><span>${esc(item.contributor_name)}</span><span>${esc(item.location_or_role || 'Worldwide')}</span></div></div>`).join('') : '<p class="col-span-full py-10 text-center text-xs text-slate-400 bg-slate-800/60 rounded-2xl border border-slate-700">No ideas submitted yet.</p>';
}

function renderSuggestions() {
    const list = document.getElementById('suggestions-list');
    const isAdmin = profile?.role === 'admin';
    list.innerHTML = db.suggestions.length ? db.suggestions.map(s => `<div class="bg-slate-50 border rounded-2xl p-4 flex justify-between gap-3"><div><h4 class="font-bold text-slate-900 text-sm">${esc(s.title)} <span class="text-xs text-teal-700 font-normal">• ${esc(s.contributor_name)}</span></h4><p class="text-xs text-slate-600 mt-1">${esc(s.details)}</p></div>${isAdmin ? `<button type="button" onclick="deleteHubItem('${s.id}')" class="text-xs text-rose-600 font-bold">Delete</button>` : ''}</div>`).join('') : '<p class="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed">No suggestions yet.</p>';
}

async function submitIdea(e) {
    e.preventDefault();
    const { error } = await sb.from('ideas_suggestions').insert([{
        kind: 'idea',
        contributor_name: document.getElementById('idea-name').value.trim(),
        location_or_role: document.getElementById('idea-location').value.trim(),
        category: document.getElementById('idea-domain').value,
        title: document.getElementById('idea-title').value.trim(),
        details: document.getElementById('idea-desc').value.trim()
    }]);
    if (error) return toast(error.message);
    e.target.reset();
    toast('Idea submitted!');
    await refreshData();
}

async function submitSuggestion(e) {
    e.preventDefault();
    const { error } = await sb.from('ideas_suggestions').insert([{
        kind: 'suggestion',
        contributor_name: document.getElementById('sug-name').value.trim(),
        location_or_role: 'Suggestion Box',
        category: 'Feedback',
        title: document.getElementById('sug-subject').value.trim(),
        details: document.getElementById('sug-text').value.trim()
    }]);
    if (error) return toast(error.message);
    e.target.reset();
    toast('Suggestion sent!');
    await refreshData();
}

async function deleteHubItem(id) {
    await sb.from('ideas_suggestions').delete().eq('id', id);
    toast('Removed.');
    await refreshData();
}

function renderNotices() {
    const box = document.getElementById('notices-box');
    const isAdmin = profile?.role === 'admin';
    box.innerHTML = db.notices.length ? db.notices.map(n => `<div class="py-2.5 flex justify-between gap-2"><div><span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-800">${esc(n.tag)}</span><p class="text-xs font-bold text-slate-900 mt-1">${esc(n.title)}</p><p class="text-[11px] text-slate-500">${esc(n.description)}</p></div>${isAdmin ? `<button type="button" onclick="deleteNotice('${n.id}')" class="text-xs text-rose-500 font-bold">X</button>` : ''}</div>`).join('') : '<p class="py-6 text-center text-xs text-slate-400">No announcements posted yet.</p>';
}

function setPhotoFilter(cat, btn) {
    photoFilter = cat;
    document.querySelectorAll('.filter-pill').forEach(b => {
        b.classList.remove('active');
        b.classList.add('text-slate-600');
    });
    btn.classList.add('active');
    btn.classList.remove('text-slate-600');
    renderPhotos();
}

function renderPhotos() {
    const grid = document.getElementById('photos-grid');
    const canDelete = profile?.role === 'admin' || profile?.role === 'group_leader';
    const items = photoFilter === 'All' ? db.photos : db.photos.filter(p => p.category === photoFilter);
    grid.innerHTML = items.length ? items.map(p => `<div class="glass-card overflow-hidden flex flex-col"><div onclick="viewPhoto('${p.id}')" class="relative h-52 bg-slate-900 cursor-pointer overflow-hidden"><img src="${esc(p.image_url)}" alt="${esc(p.title)}" class="w-full h-full object-cover">${canDelete ? `<button type="button" onclick="event.stopPropagation(); deletePhoto('${p.id}')" class="absolute top-3 right-3 bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">Delete</button>` : ''}</div><div class="p-4"><h3 class="font-bold text-slate-900 text-sm">${esc(p.title)}</h3><p class="text-xs text-slate-500 mt-1">${esc(p.description || '')}</p></div></div>`).join('') : '<div class="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed text-xs text-slate-500">No photos in this category yet.</div>';
}

function renderVideos() {
    const grid = document.getElementById('videos-grid');
    const canDelete = profile?.role === 'admin' || profile?.role === 'group_leader';
    grid.innerHTML = db.videos.length ? db.videos.map(v => {
        const thumb = v.thumbnail_url || ytThumb(v.video_url) || 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=800&q=80';
        return `<div class="glass-card overflow-hidden flex flex-col"><div onclick="viewVideo('${v.id}')" class="relative h-48 bg-slate-900 cursor-pointer flex items-center justify-center"><img src="${esc(thumb)}" class="w-full h-full object-cover opacity-80"><span class="absolute bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-full">Play</span>${canDelete ? `<button type="button" onclick="event.stopPropagation(); deleteVideo('${v.id}')" class="absolute top-3 right-3 bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">Delete</button>` : ''}</div><div class="p-4"><span class="text-[10px] font-extrabold uppercase text-indigo-600">${esc(v.team)}</span><h3 class="font-bold text-slate-900 text-sm mt-0.5">${esc(v.title)}</h3><p class="text-xs text-slate-500 mt-1">${esc(v.description || '')}</p></div></div>`;
    }).join('') : '<div class="col-span-full py-12 text-center bg-slate-50 rounded-2xl border border-dashed text-xs text-slate-500">No videos added yet.</div>';
}

function renderAvatar(name, photoUrl, sizeClass = 'w-12 h-12 text-lg', bgClass = 'bg-teal-700') {
    if (photoUrl) return `<img src="${esc(photoUrl)}" alt="${esc(name)}" class="${sizeClass} rounded-2xl object-cover border border-slate-200 shrink-0">`;
    return `<div class="${sizeClass} rounded-2xl ${bgClass} text-white font-extrabold flex items-center justify-center shrink-0">${esc((name || 'A').charAt(0).toUpperCase())}</div>`;
}

function renderRoleCard(containerId, person, roleHeading, roleKey) {
    const box = document.getElementById(containerId);
    if (!box) return;
    if (!person) {
        box.innerHTML = `<div class="glass-card p-6 text-center text-xs text-slate-500">${esc(roleHeading)} not added yet.</div>`;
        return;
    }
    box.innerHTML = `<div class="glass-card p-6 flex flex-col sm:flex-row gap-5 items-center h-full">${renderAvatar(person.name, person.photo_url, 'w-20 h-20 text-2xl', roleKey === 'facilitator' ? 'bg-cyan-700' : 'bg-teal-700')}<div class="flex-1"><span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-teal-50 text-teal-800">${esc(roleHeading)} • ${esc(person.qualification)}</span><h3 class="text-lg font-extrabold text-slate-900 mt-1">${esc(person.name)}</h3><p class="text-xs font-semibold text-teal-700">${esc(person.designation)} • ${esc(person.specialization)}</p><p class="text-xs text-slate-600 mt-2">${esc(person.bio)}</p><p class="text-[11px] font-semibold text-slate-700 mt-2">${esc(person.email)} • ${esc(person.phone)} • ${esc(person.office_hours)}</p></div></div>`;
}

function openRoleProfileModal(roleKey) {
    const isFac = roleKey === 'facilitator';
    const person = (isFac ? db.facilitator : db.incharge) || {};
    document.getElementById('rp-key').value = roleKey;
    document.getElementById('rp-modal-title').textContent = isFac ? 'Edit ATL Facilitator' : 'Edit ATL In-Charge';
    document.getElementById('rp-name').value = person.name || '';
    document.getElementById('rp-desig').value = person.designation || '';
    document.getElementById('rp-photo-url').value = person.photo_url || '';
    document.getElementById('rp-qual').value = person.qualification || '';
    document.getElementById('rp-spec').value = person.specialization || '';
    document.getElementById('rp-email').value = person.email || '';
    document.getElementById('rp-phone').value = person.phone || '';
    document.getElementById('rp-hours').value = person.office_hours || '';
    document.getElementById('rp-bio').value = person.bio || '';
    document.getElementById('role-profile-modal').classList.remove('hidden');
}

async function submitRoleProfile(e) {
    e.preventDefault();
    const recordId = document.getElementById('rp-key').value === 'facilitator' ? 2 : 1;
    const file = document.getElementById('rp-photo-file').files[0];
    let photoUrl = document.getElementById('rp-photo-url').value.trim();
    if (file) photoUrl = await uploadToBucket(file, 'avatars');
    const { error } = await sb.from('instructor').upsert({
        id: recordId,
        name: document.getElementById('rp-name').value.trim(),
        designation: document.getElementById('rp-desig').value.trim(),
        photo_url: photoUrl || null,
        qualification: document.getElementById('rp-qual').value.trim(),
        specialization: document.getElementById('rp-spec').value.trim(),
        email: document.getElementById('rp-email').value.trim(),
        phone: document.getElementById('rp-phone').value.trim(),
        office_hours: document.getElementById('rp-hours').value.trim(),
        bio: document.getElementById('rp-bio').value.trim()
    });
    if (error) return toast(error.message);
    closeModal('role-profile-modal');
    toast('Profile saved!');
    await refreshData();
}

function getMemberTypeLabel(m) {
    return m.member_type || (m.is_group_leader ? 'Group Leader' : 'Student Member');
}

function isFeaturedLeadershipType(t) {
    const found = db.memberTypes.find(x => x.type_name === t);
    if (found) return !!found.is_leader;
    return /leader|chairman|treasur|head|captain/i.test(t || '');
}

function renderLeaders() {
    const grid = document.getElementById('leaders-grid');
    const leaders = db.members.filter(m => m.is_group_leader || isFeaturedLeadershipType(getMemberTypeLabel(m)));
    grid.innerHTML = leaders.length ? leaders.map(l => `<div class="glass-card p-5 border-t-4 border-t-amber-400"><span class="text-[10px] font-extrabold uppercase text-amber-800 bg-amber-100 px-2 py-0.5 rounded">${esc(getMemberTypeLabel(l))}</span><div class="flex items-center gap-3 mt-3">${renderAvatar(l.full_name, l.photo_url, 'w-12 h-12 text-base')}<div><h3 class="font-bold text-slate-900 text-base">${esc(l.full_name)}</h3><p class="text-xs text-slate-500">${esc(l.class_section)} • ${esc(l.atl_id)}</p></div></div><p class="text-xs font-semibold text-teal-700 mt-3">${esc(l.squad)}</p></div>`).join('') : '<div class="col-span-full glass-card p-6 text-center text-xs text-slate-500">No leadership roles added yet.</div>';
}

function renderMembers() {
    const tbody = document.getElementById('members-tbody');
    const q = document.getElementById('search-input').value.toLowerCase().trim();
    const tf = document.getElementById('type-filter-select').value;
    const canEdit = profile?.role === 'admin' || profile?.role === 'group_leader';
    const list = db.members.filter(m => {
        const mt = getMemberTypeLabel(m);
        return (tf === 'All' || mt === tf) && (!q || m.full_name.toLowerCase().includes(q) || m.atl_id.toLowerCase().includes(q) || mt.toLowerCase().includes(q));
    });
    tbody.innerHTML = list.length ? list.map(m => `<tr class="hover:bg-slate-50"><td class="py-3 px-4">${renderAvatar(m.full_name, m.photo_url, 'w-9 h-9 text-xs')}</td><td class="py-3 px-4 font-mono text-xs font-bold">${esc(m.atl_id)}</td><td class="py-3 px-4"><div class="font-bold">${esc(m.full_name)}</div><span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-800">${esc(getMemberTypeLabel(m))}</span></td><td class="py-3 px-4 text-xs">${esc(m.class_section)}</td><td class="py-3 px-4 text-xs">${esc(m.squad)}</td><td class="py-3 px-4 text-xs text-teal-700">${esc(m.project_title || '-')}</td><td class="py-3 px-4 text-xs">${(m.skills || []).join(', ')}</td>${canEdit ? `<td class="py-3 px-4 text-right"><button type="button" onclick="deleteMember('${m.id}')" class="text-xs font-bold text-rose-600">Remove</button></td>` : ''}</tr>`).join('') : '<tr><td colspan="8" class="py-10 text-center text-xs text-slate-400">No members found.</td></tr>';
}

async function deletePhoto(id) { await sb.from('photos').delete().eq('id', id); toast('Photo deleted.'); await refreshData(); }
async function deleteVideo(id) { await sb.from('videos').delete().eq('id', id); toast('Video deleted.'); await refreshData(); }
async function deleteNotice(id) { await sb.from('notices').delete().eq('id', id); toast('Notice deleted.'); await refreshData(); }
async function deleteMember(id) { await sb.from('members').delete().eq('id', id); toast('Member removed.'); await refreshData(); }

function triggerPhotoUpload() {
    if (!user) {
        toast('Please log in first.');
        return openLoginModal();
    }
    openPhotoModal();
}
function openPhotoModal() { document.getElementById('photo-modal').classList.remove('hidden'); }
function openVideoModal() { document.getElementById('video-modal').classList.remove('hidden'); }
function openNoticeModal() { document.getElementById('notice-modal').classList.remove('hidden'); }

function openMemberModal() {
    const next = String(db.members.length + 1).padStart(2, '0');
    syncMemberTypeDropdowns();
    document.getElementById('m-id').value = `JNVC-ATL-${next}`;
    document.getElementById('m-username').value = `jnvc_atl${next}`;
    genPass();
    document.getElementById('provision-box').classList.toggle('hidden', profile?.role !== 'admin');
    document.getElementById('member-modal').classList.remove('hidden');
}

function genPass() { document.getElementById('m-pass').value = 'ATL@' + Math.random().toString(36).slice(2, 8).toUpperCase(); }

async function uploadToBucket(file, folder) {
    const path = `${folder}/${Date.now()}.${file.name.split('.').pop()}`;
    const { error } = await sb.storage.from(ATL_CONFIG.BUCKET).upload(path, file);
    if (error) throw error;
    return sb.storage.from(ATL_CONFIG.BUCKET).getPublicUrl(path).data.publicUrl;
}

async function submitPhoto(e) {
    e.preventDefault();
    const file = document.getElementById('p-file').files[0];
    let url = document.getElementById('p-url').value.trim();
    if (file) url = await uploadToBucket(file, 'photos');
    const { error } = await sb.from('photos').insert([{
        title: document.getElementById('p-title').value.trim(),
        category: document.getElementById('p-cat').value,
        image_url: url,
        description: document.getElementById('p-desc').value.trim(),
        uploaded_by: profile?.full_name || getDisplayUsername(user.email)
    }]);
    if (error) return toast(error.message);
    closeModal('photo-modal');
    toast('Photo uploaded!');
    await refreshData();
}

async function submitVideo(e) {
    e.preventDefault();
    const file = document.getElementById('v-file').files[0];
    let url = document.getElementById('v-url').value.trim();
    url = file ? await uploadToBucket(file, 'videos') : toYtEmbed(url);
    const { error } = await sb.from('videos').insert([{
        title: document.getElementById('v-title').value.trim(),
        team: document.getElementById('v-team').value.trim(),
        video_url: url,
        thumbnail_url: ytThumb(url),
        description: document.getElementById('v-desc').value.trim()
    }]);
    if (error) return toast(error.message);
    closeModal('video-modal');
    toast('Video published!');
    await refreshData();
}

async function submitMember(e) {
    e.preventDefault();
    const mType = document.getElementById('m-type').value;
    const isLeader = isFeaturedLeadershipType(mType);
    const photoFile = document.getElementById('m-photo-file').files[0];
    let photoUrl = document.getElementById('m-photo-url').value.trim();
    if (photoFile) photoUrl = await uploadToBucket(photoFile, 'avatars');

    const payload = {
        atl_id: document.getElementById('m-id').value.trim(),
        full_name: document.getElementById('m-name').value.trim(),
        class_section: document.getElementById('m-class').value.trim(),
        squad: document.getElementById('m-squad').value,
        project_title: document.getElementById('m-project').value.trim(),
        skills: document.getElementById('m-skills').value.split(',').map(s => s.trim()).filter(Boolean),
        is_group_leader: isLeader,
        photo_url: photoUrl || null
    };

    let { error } = await sb.from('members').insert([{ ...payload, member_type: mType }]);
    if (error && error.message.includes('member_type')) ({ error } = await sb.from('members').insert([payload]));
    if (error) return toast(error.message);

    if (profile?.role === 'admin' && document.getElementById('m-make-login').checked) {
        const rawUsername = document.getElementById('m-username').value.trim();
        const email = usernameToAuthEmail(rawUsername);
        const password = document.getElementById('m-pass').value;
        const role = isLeader ? 'group_leader' : document.getElementById('m-role').value;
        const tempSb = window.supabase.createClient(ATL_CONFIG.SUPABASE_URL, ATL_CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
        const { data: signUpData, error: authErr } = await tempSb.auth.signUp({ email, password, options: { data: { full_name: payload.full_name, role } } });
        if (authErr) return toast('Member saved, login error: ' + authErr.message);
        if (signUpData?.user?.id) await sb.from('profiles').upsert({ id: signUpData.user.id, email, full_name: payload.full_name, role });
        closeModal('member-modal');
        alert(`Login Created!\nUsername: ${rawUsername}\nPassword: ${password}\nRole: ${role}`);
        await refreshData();
        return;
    }
    closeModal('member-modal');
    toast('Member added!');
    await refreshData();
}

async function submitNotice(e) {
    e.preventDefault();
    const { error } = await sb.from('notices').insert([{
        title: document.getElementById('n-title').value.trim(),
        tag: document.getElementById('n-tag').value,
        description: document.getElementById('n-desc').value.trim()
    }]);
    if (error) return toast(error.message);
    closeModal('notice-modal');
    toast('Notice posted!');
    await refreshData();
}

function viewPhoto(id) {
    const p = db.photos.find(x => x.id === id);
    if (!p) return;
    document.getElementById('viewer-video-wrap').classList.add('hidden');
    const img = document.getElementById('viewer-img');
    img.src = p.image_url;
    img.classList.remove('hidden');
    document.getElementById('viewer-title').textContent = p.title;
    document.getElementById('viewer-sub').textContent = p.description || '';
    document.getElementById('viewer-modal').classList.remove('hidden');
}

function viewVideo(id) {
    const v = db.videos.find(x => x.id === id);
    if (!v) return;
    document.getElementById('viewer-img').classList.add('hidden');
    document.getElementById('viewer-video-wrap').classList.remove('hidden');
    const iframe = document.getElementById('viewer-iframe');
    const vid = document.getElementById('viewer-vid');
    if (v.video_url.includes('youtube.com/embed/')) {
        vid.classList.add('hidden');
        iframe.src = v.video_url;
        iframe.classList.remove('hidden');
    } else {
        iframe.classList.add('hidden');
        vid.src = v.video_url;
        vid.classList.remove('hidden');
    }
    document.getElementById('viewer-title').textContent = v.title;
    document.getElementById('viewer-sub').textContent = v.description || '';
    document.getElementById('viewer-modal').classList.remove('hidden');
}

function closeViewer() {
    document.getElementById('viewer-iframe').src = '';
    document.getElementById('viewer-vid').pause();
    closeModal('viewer-modal');
}

function toYtEmbed(url) {
    if (url.includes('watch?v=')) return 'https://www.youtube.com/embed/' + url.split('v=')[1].split('&')[0];
    if (url.includes('youtu.be/')) return 'https://www.youtube.com/embed/' + url.split('youtu.be/')[1].split('?')[0];
    return url;
}

function ytThumb(url) {
    const m = (url || '').match(/(?:embed\/|v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : '';
}

function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
function show(id, flag) { document.getElementById(id)?.classList.toggle('hidden', !flag); }

function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(window._t);
    window._t = setTimeout(() => t.classList.add('hidden'), 3500);
}

function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&',
        '<': '<',
        '>': '>',
        '"': '"',
        "'": '''
    }[c]));
}

boot();
