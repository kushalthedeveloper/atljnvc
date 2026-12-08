let sb = null;
let user = null;
let profile = null;
let photoFilter = 'All';

const db = {
    notices: [],
    photos: [],
    videos: [],
    instructor: null,
    members: [],
    ideas: [],
    suggestions: []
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
    const noticeBox = document.getElementById('notices-box');
    try {
        const cfg = window.ATL_CONFIG;
        if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
            throw new Error('supabase-config.js could not be loaded.');
        }

        sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

        const { data: sessionData, error: sessionErr } = await sb.auth.getSession();
        if (sessionErr) throw sessionErr;

        if (sessionData?.session?.user) {
            user = sessionData.session.user;
            await loadProfile();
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

        if (new URLSearchParams(window.location.search).get('login') === '1' && !user) {
            openLoginModal();
        }
    } catch (err) {
        console.error('Boot error:', err);
        if (noticeBox) {
            noticeBox.innerHTML = `<p class="py-6 text-center text-xs text-rose-600 font-semibold">${esc(err.message)}</p>`;
        }
        renderAll(true);
    }
}

async function loadProfile() {
    if (!sb || !user) return;
    try {
        const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
        if (error) console.warn('Profile lookup warning:', error.message);

        profile = data || {
            id: user.id,
            email: user.email,
            full_name: user.user_metadata?.full_name || getDisplayUsername(user.email),
            role: user.user_metadata?.role || 'admin'
        };
    } catch (_e) {
        profile = {
            id: user.id,
            email: user.email,
            full_name: getDisplayUsername(user.email),
            role: 'admin'
        };
    }
    updateRoleUI();
}

async function refreshData() {
    if (!sb) return;
    const [n, p, v, i, m, hub] = await Promise.all([
        sb.from('notices').select('*').order('created_at', { ascending: false }),
        sb.from('photos').select('*').order('created_at', { ascending: false }),
        sb.from('videos').select('*').order('created_at', { ascending: false }),
        sb.from('instructor').select('*').eq('id', 1).maybeSingle(),
        sb.from('members').select('*').order('created_at', { ascending: true }),
        sb.from('ideas_suggestions').select('*').order('created_at', { ascending: false })
    ]);

    if (n.error) {
        const box = document.getElementById('notices-box');
        if (box) box.innerHTML = `<p class="py-6 text-center text-xs text-rose-600">${esc(n.error.message)}</p>`;
    }

    db.notices = n.data || [];
    db.photos = p.data || [];
    db.videos = v.data || [];
    db.instructor = i.data || null;
    db.members = m.data || [];

    const allHub = hub.data || [];
    db.ideas = allHub.filter(x => x.kind === 'idea');
    db.suggestions = allHub.filter(x => x.kind === 'suggestion');

    renderAll(!!n.error);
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
    const role = profile?.role || null;
    const logged = !!user && !!role;

    document.getElementById('open-login-btn')?.classList.toggle('hidden', logged);
    document.getElementById('logout-btn')?.classList.toggle('hidden', !logged);
    document.getElementById('user-pill')?.classList.toggle('hidden', !logged);
    document.getElementById('user-pill')?.classList.toggle('flex', logged);
    document.getElementById('workspace-bar')?.classList.toggle('hidden', !logged);

    if (logged) {
        const displayUser = getDisplayUsername(user.email);
        document.getElementById('nav-user-label').textContent = `${displayUser} (${role})`;
        document.getElementById('role-badge').textContent = role.replace('_', ' ');
        const hints = {
            admin: 'Full Admin Control: Add members & usernames, edit instructor, post notices, upload & delete photos/videos.',
            group_leader: 'Group Leader Control: Upload & delete photos/videos, and register squad members.',
            student: 'Student Member Control: Upload lab & project photos.'
        };
        document.getElementById('role-hint').textContent = hints[role] || '';
    }

    const isAdmin = role === 'admin';
    const isLeaderOrAdmin = role === 'admin' || role === 'group_leader';

    show('act-video', isLeaderOrAdmin);
    show('sec-video-btn', isLeaderOrAdmin);
    show('act-member', isLeaderOrAdmin);
    show('th-actions', isLeaderOrAdmin);
    show('act-instructor', isAdmin);
    show('sec-inst-btn', isAdmin);
    show('act-notice', isAdmin);
}

function renderAll(skipNoticesOnError = false) {
    document.getElementById('count-members').textContent = db.members.length;
    document.getElementById('count-photos').textContent = db.photos.length;
    document.getElementById('count-videos').textContent = db.videos.length;
    document.getElementById('count-ideas').textContent = db.ideas.length;
    if (!skipNoticesOnError) renderNotices();
    renderPhotos();
    renderVideos();
    renderIdeas();
    renderSuggestions();
    renderInstructor();
    renderLeaders();
    renderMembers();
}

function renderIdeas() {
    const wall = document.getElementById('ideas-wall');
    const isAdmin = profile?.role === 'admin';

    if (!db.ideas.length) {
        wall.innerHTML = `
            <p class="col-span-full py-10 text-center text-xs text-slate-400 bg-slate-800/60 rounded-2xl border border-slate-700">
                No innovation ideas submitted yet. Be the first from anywhere in the world to share an idea!
            </p>`;
        return;
    }

    wall.innerHTML = db.ideas.map(item => `
        <div class="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 flex flex-col justify-between">
            <div>
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-amber-400/20 text-amber-300">${esc(item.category || 'Innovation')}</span>
                    ${isAdmin ? `<button onclick="deleteHubItem('${item.id}')" class="text-[11px] text-rose-400 font-bold hover:underline">Delete</button>` : ''}
                </div>
                <h4 class="font-bold text-white text-base mt-2">${esc(item.title)}</h4>
                <p class="text-xs text-slate-300 mt-1.5 leading-relaxed">${esc(item.details)}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-700/80 text-[11px] text-teal-300 font-semibold flex justify-between">
                <span>${esc(item.contributor_name)}</span>
                <span>🌍 ${esc(item.location_or_role || 'Worldwide')}</span>
            </div>
        </div>
    `).join('');
}

function renderSuggestions() {
    const list = document.getElementById('suggestions-list');
    const isAdmin = profile?.role === 'admin';

    if (!db.suggestions.length) {
        list.innerHTML = '<p class="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-300">No suggestions submitted yet.</p>';
        return;
    }

    list.innerHTML = db.suggestions.map(s => `
        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-3">
            <div>
                <div class="flex items-center gap-2">
                    <h4 class="font-bold text-slate-900 text-sm">${esc(s.title)}</h4>
                    <span class="text-[11px] text-teal-700 font-semibold">• ${esc(s.contributor_name)}</span>
                </div>
                <p class="text-xs text-slate-600 mt-1 leading-relaxed">${esc(s.details)}</p>
            </div>
            ${isAdmin ? `<button onclick="deleteHubItem('${s.id}')" class="text-xs text-rose-600 font-bold hover:underline shrink-0">Delete</button>` : ''}
        </div>
    `).join('');
}

async function submitIdea(e) {
    e.preventDefault();
    if (!sb) return toast('Database not connected.');
    const btn = document.getElementById('idea-submit-btn');
    btn.disabled = true;
    try {
        const { error } = await sb.from('ideas_suggestions').insert([{
            kind: 'idea',
            contributor_name: document.getElementById('idea-name').value.trim(),
            location_or_role: document.getElementById('idea-location').value.trim(),
            category: document.getElementById('idea-domain').value,
            title: document.getElementById('idea-title').value.trim(),
            details: document.getElementById('idea-desc').value.trim()
        }]);
        if (error) throw error;
        e.target.reset();
        toast('Your idea has been added to the Innovative Hub!');
        await refreshData();
    } catch (err) {
        toast(err.message);
    } finally {
        btn.disabled = false;
    }
}

async function submitSuggestion(e) {
    e.preventDefault();
    if (!sb) return toast('Database not connected.');
    const btn = document.getElementById('sug-submit-btn');
    btn.disabled = true;
    try {
        const { error } = await sb.from('ideas_suggestions').insert([{
            kind: 'suggestion',
            contributor_name: document.getElementById('sug-name').value.trim(),
            location_or_role: 'Suggestion Box',
            category: 'Feedback',
            title: document.getElementById('sug-subject').value.trim(),
            details: document.getElementById('sug-text').value.trim()
        }]);
        if (error) throw error;
        e.target.reset();
        toast('Suggestion submitted!');
        await refreshData();
    } catch (err) {
        toast(err.message);
    } finally {
        btn.disabled = false;
    }
}

async function deleteHubItem(id) {
    const { error } = await sb.from('ideas_suggestions').delete().eq('id', id);
    if (error) return toast('Delete failed: ' + error.message);
    toast('Entry removed.');
    await refreshData();
}

function renderNotices() {
    const box = document.getElementById('notices-box');
    const isAdmin = profile?.role === 'admin';
    if (!db.notices.length) {
        box.innerHTML = '<p class="py-6 text-center text-xs text-slate-400">No announcements posted yet.</p>';
        return;
    }
    box.innerHTML = db.notices.map(n => `
        <div class="py-2.5 flex justify-between items-start gap-2">
            <div>
                <span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-800">${esc(n.tag)}</span>
                <p class="text-xs font-bold text-slate-900 mt-1">${esc(n.title)}</p>
                <p class="text-[11px] text-slate-500">${esc(n.description)}</p>
            </div>
            ${isAdmin ? `<button onclick="deleteNotice('${n.id}')" class="text-xs text-rose-500 font-bold">✕</button>` : ''}
        </div>
    `).join('');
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

    if (!items.length) {
        grid.innerHTML = '<div class="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">No photos uploaded in this category yet.</div>';
        return;
    }

    grid.innerHTML = items.map(p => `
        <div class="glass-card overflow-hidden flex flex-col">
            <div onclick="viewPhoto('${p.id}')" class="relative h-52 bg-slate-900 cursor-pointer overflow-hidden">
                <img src="${esc(p.image_url)}" alt="${esc(p.title)}" class="w-full h-full object-cover hover:scale-105 transition duration-300">
                <span class="absolute top-3 left-3 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-900/80 text-white">${esc(p.category)}</span>
                ${canDelete ? `<button onclick="event.stopPropagation(); deletePhoto('${p.id}')" class="absolute top-3 right-3 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shadow">Delete</button>` : ''}
            </div>
            <div class="p-4 flex-1 flex flex-col justify-between">
                <div>
                    <h3 class="font-bold text-slate-900 text-sm">${esc(p.title)}</h3>
                    <p class="text-xs text-slate-500 mt-1">${esc(p.description || '')}</p>
                </div>
                <div class="flex items-center justify-between text-[11px] text-slate-400 mt-3 pt-2 border-t border-slate-100">
                    <span>By ${esc(p.uploaded_by || 'ATL Member')}</span>
                    ${canDelete ? `<button onclick="deletePhoto('${p.id}')" class="text-rose-600 font-bold hover:underline">Delete</button>` : ''}
                </div>
            </div>
        </div>
    `).join('');
}

function renderVideos() {
    const grid = document.getElementById('videos-grid');
    const canDelete = profile?.role === 'admin' || profile?.role === 'group_leader';

    if (!db.videos.length) {
        grid.innerHTML = '<div class="col-span-full py-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">No project videos added yet.</div>';
        return;
    }

    grid.innerHTML = db.videos.map(v => {
        const thumb = v.thumbnail_url || ytThumb(v.video_url) || 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=800&q=80';
        return `
        <div class="glass-card overflow-hidden flex flex-col">
            <div onclick="viewVideo('${v.id}')" class="relative h-48 bg-slate-900 cursor-pointer flex items-center justify-center group">
                <img src="${esc(thumb)}" class="w-full h-full object-cover opacity-80">
                <div class="absolute w-12 h-12 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-lg group-hover:scale-110 transition">▶</div>
                ${canDelete ? `<button onclick="event.stopPropagation(); deleteVideo('${v.id}')" class="absolute top-3 right-3 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shadow">Delete</button>` : ''}
            </div>
            <div class="p-4 flex-1 flex flex-col justify-between">
                <div>
                    <span class="text-[10px] font-extrabold uppercase text-indigo-600">${esc(v.team)}</span>
                    <h3 class="font-bold text-slate-900 text-sm mt-0.5">${esc(v.title)}</h3>
                    <p class="text-xs text-slate-500 mt-1">${esc(v.description || '')}</p>
                </div>
                ${canDelete ? `<div class="mt-3 pt-2 border-t border-slate-100 text-right"><button onclick="deleteVideo('${v.id}')" class="text-[11px] text-rose-600 font-bold hover:underline">Delete Video</button></div>` : ''}
            </div>
        </div>`;
    }).join('');
}

function renderInstructor() {
    const box = document.getElementById('instructor-box');
    const i = db.instructor;
    if (!i) {
        box.innerHTML = '<div class="glass-card p-8 text-center text-xs text-slate-500">ATL Instructor details not added yet. Admin can add them after logging in.</div>';
        return;
    }
    box.innerHTML = `
        <div class="glass-card p-6 sm:p-8 flex flex-col md:flex-row gap-6 items-center">
            <div class="w-20 h-20 rounded-2xl bg-teal-700 text-white font-extrabold text-3xl flex items-center justify-center shrink-0">
                ${esc(i.name.charAt(0).toUpperCase())}
            </div>
            <div class="flex-1 text-center md:text-left">
                <span class="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-teal-50 text-teal-800">${esc(i.qualification)}</span>
                <h3 class="text-xl font-extrabold text-slate-900 mt-1">${esc(i.name)}</h3>
                <p class="text-sm font-semibold text-teal-700">${esc(i.designation)} • ${esc(i.specialization)}</p>
                <p class="text-xs text-slate-600 mt-2 leading-relaxed">${esc(i.bio)}</p>
                <div class="flex flex-wrap justify-center md:justify-start gap-4 mt-3 text-xs font-semibold text-slate-700">
                    <span>📧 ${esc(i.email)}</span>
                    <span>📞 ${esc(i.phone)}</span>
                    <span>🕒 ${esc(i.office_hours)}</span>
                </div>
            </div>
        </div>`;
}

function renderLeaders() {
    const grid = document.getElementById('leaders-grid');
    const leaders = db.members.filter(m => m.is_group_leader);
    if (!leaders.length) {
        grid.innerHTML = '<div class="col-span-full glass-card p-6 text-center text-xs text-slate-500">No squad group leaders assigned yet.</div>';
        return;
    }
    grid.innerHTML = leaders.map(l => `
        <div class="glass-card p-5 border-t-4 border-t-amber-400">
            <span class="text-[10px] font-extrabold uppercase text-amber-700 bg-amber-50 px-2 py-0.5 rounded">Group Leader</span>
            <h3 class="font-bold text-slate-900 text-base mt-2">${esc(l.full_name)}</h3>
            <p class="text-xs text-slate-500">${esc(l.class_section)} • ${esc(l.atl_id)}</p>
            <p class="text-xs font-semibold text-teal-700 mt-2">${esc(l.squad)}</p>
        </div>
    `).join('');
}

function renderMembers() {
    const tbody = document.getElementById('members-tbody');
    const q = document.getElementById('search-input').value.toLowerCase().trim();
    const squad = document.getElementById('squad-select').value;
    const canEdit = profile?.role === 'admin' || profile?.role === 'group_leader';

    const list = db.members.filter(m => {
        const skills = Array.isArray(m.skills) ? m.skills : [];
        const okSquad = squad === 'All' || m.squad === squad;
        const okSearch = !q || m.full_name.toLowerCase().includes(q) || m.atl_id.toLowerCase().includes(q) || skills.some(s => s.toLowerCase().includes(q));
        return okSquad && okSearch;
    });

    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400">No student members found.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(m => `
        <tr class="hover:bg-slate-50">
            <td class="py-3 px-4 font-mono text-xs font-bold text-slate-600">${esc(m.atl_id)}</td>
            <td class="py-3 px-4 font-bold text-slate-900">${esc(m.full_name)}</td>
            <td class="py-3 px-4 text-xs text-slate-600">${esc(m.class_section)}</td>
            <td class="py-3 px-4 text-xs font-semibold text-slate-700">${esc(m.squad)}</td>
            <td class="py-3 px-4 text-xs text-teal-700 font-medium">${esc(m.project_title || '—')}</td>
            <td class="py-3 px-4 text-xs text-slate-600">${(m.skills || []).join(', ')}</td>
            ${canEdit ? `<td class="py-3 px-4 text-right"><button onclick="deleteMember('${m.id}')" class="text-xs font-bold text-rose-600 hover:underline">Remove</button></td>` : ''}
        </tr>
    `).join('');
}

function extractStoragePath(publicUrl) {
    if (!publicUrl) return null;
    const bucket = window.ATL_CONFIG.BUCKET;
    const marker = `/object/public/${bucket}/`;
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

async function deletePhoto(id) {
    if (!confirm('Delete this photo permanently?')) return;
    const item = db.photos.find(p => p.id === id);
    const { error } = await sb.from('photos').delete().eq('id', id);
    if (error) return toast('Delete failed: ' + error.message);

    const storagePath = extractStoragePath(item?.image_url);
    if (storagePath) {
        await sb.storage.from(window.ATL_CONFIG.BUCKET).remove([storagePath]);
    }
    toast('Photo deleted.');
    await refreshData();
}

async function deleteVideo(id) {
    if (!confirm('Delete this video permanently?')) return;
    const item = db.videos.find(v => v.id === id);
    const { error } = await sb.from('videos').delete().eq('id', id);
    if (error) return toast('Delete failed: ' + error.message);

    const storagePath = extractStoragePath(item?.video_url);
    if (storagePath) {
        await sb.storage.from(window.ATL_CONFIG.BUCKET).remove([storagePath]);
    }
    toast('Video deleted.');
    await refreshData();
}

async function deleteNotice(id) {
    const { error } = await sb.from('notices').delete().eq('id', id);
    if (error) return toast('Delete failed: ' + error.message);
    toast('Notice deleted.');
    await refreshData();
}

async function deleteMember(id) {
    if (!confirm('Remove this member from the ATL directory?')) return;
    const { error } = await sb.from('members').delete().eq('id', id);
    if (error) return toast('Remove failed: ' + error.message);
    toast('Member removed.');
    await refreshData();
}

function triggerPhotoUpload() {
    if (!user) {
        toast('Please log in first to upload a photo.');
        return openLoginModal();
    }
    openPhotoModal();
}

function openPhotoModal() { document.getElementById('photo-modal').classList.remove('hidden'); }
function openVideoModal() { document.getElementById('video-modal').classList.remove('hidden'); }
function openNoticeModal() { document.getElementById('notice-modal').classList.remove('hidden'); }

function openInstructorModal() {
    const i = db.instructor || {};
    document.getElementById('i-name').value = i.name || '';
    document.getElementById('i-desig').value = i.designation || '';
    document.getElementById('i-qual').value = i.qualification || '';
    document.getElementById('i-spec').value = i.specialization || '';
    document.getElementById('i-email').value = i.email || '';
    document.getElementById('i-phone').value = i.phone || '';
    document.getElementById('i-hours').value = i.office_hours || '';
    document.getElementById('i-bio').value = i.bio || '';
    document.getElementById('instructor-modal').classList.remove('hidden');
}

function openMemberModal() {
    const nextNum = String(db.members.length + 1).padStart(2, '0');
    document.getElementById('m-id').value = `JNVC-ATL-${nextNum}`;
    document.getElementById('m-username').value = `jnvc_atl${nextNum}`;
    genPass();
    document.getElementById('provision-box').classList.toggle('hidden', profile?.role !== 'admin');
    document.getElementById('member-modal').classList.remove('hidden');
}

function genPass() {
    document.getElementById('m-pass').value = 'ATL@' + Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function uploadToBucket(file, folder) {
    const ext = file.name.split('.').pop();
    const path = `${folder}/${Date.now()}.${ext}`;
    const { error } = await sb.storage.from(window.ATL_CONFIG.BUCKET).upload(path, file);
    if (error) throw error;
    return sb.storage.from(window.ATL_CONFIG.BUCKET).getPublicUrl(path).data.publicUrl;
}

async function submitPhoto(e) {
    e.preventDefault();
    const btn = document.getElementById('p-submit');
    btn.disabled = true;
    try {
        const file = document.getElementById('p-file').files[0];
        let url = document.getElementById('p-url').value.trim();
        if (file) url = await uploadToBucket(file, 'photos');
        if (!url) throw new Error('Select a file or paste an image URL.');

        const { error } = await sb.from('photos').insert([{
            title: document.getElementById('p-title').value.trim(),
            category: document.getElementById('p-cat').value,
            image_url: url,
            description: document.getElementById('p-desc').value.trim(),
            uploaded_by: profile?.full_name || getDisplayUsername(user.email)
        }]);
        if (error) throw error;
        closeModal('photo-modal');
        toast('Photo uploaded!');
        await refreshData();
    } catch (err) {
        toast(err.message);
    } finally {
        btn.disabled = false;
    }
}

async function submitVideo(e) {
    e.preventDefault();
    const btn = document.getElementById('v-submit');
    btn.disabled = true;
    try {
        const file = document.getElementById('v-file').files[0];
        let url = document.getElementById('v-url').value.trim();
        if (file) url = await uploadToBucket(file, 'videos');
        else url = toYtEmbed(url);
        if (!url) throw new Error('Select a video file or paste a YouTube URL.');

        const { error } = await sb.from('videos').insert([{
            title: document.getElementById('v-title').value.trim(),
            team: document.getElementById('v-team').value.trim(),
            video_url: url,
            thumbnail_url: ytThumb(url),
            description: document.getElementById('v-desc').value.trim()
        }]);
        if (error) throw error;
        closeModal('video-modal');
        toast('Video published!');
        await refreshData();
    } catch (err) {
        toast(err.message);
    } finally {
        btn.disabled = false;
    }
}

async function submitMember(e) {
    e.preventDefault();
    const btn = document.getElementById('m-submit');
    btn.disabled = true;
    try {
        const isLeader = document.getElementById('m-leader').checked;
        const payload = {
            atl_id: document.getElementById('m-id').value.trim(),
            full_name: document.getElementById('m-name').value.trim(),
            class_section: document.getElementById('m-class').value.trim(),
            squad: document.getElementById('m-squad').value,
            project_title: document.getElementById('m-project').value.trim(),
            skills: document.getElementById('m-skills').value.split(',').map(s => s.trim()).filter(Boolean),
            is_group_leader: isLeader
        };

        const { error } = await sb.from('members').insert([payload]);
        if (error) throw error;

        if (profile?.role === 'admin' && document.getElementById('m-make-login').checked) {
            const rawUsername = document.getElementById('m-username').value.trim();
            if (!rawUsername) throw new Error('Please enter a username.');

            const email = usernameToAuthEmail(rawUsername);
            const password = document.getElementById('m-pass').value;
            const role = isLeader ? 'group_leader' : document.getElementById('m-role').value;

            const tempSb = window.supabase.createClient(
                window.ATL_CONFIG.SUPABASE_URL,
                window.ATL_CONFIG.SUPABASE_ANON_KEY,
                { auth: { persistSession: false } }
            );
            const { error: authErr } = await tempSb.auth.signUp({
                email,
                password,
                options: { data: { full_name: payload.full_name, role } }
            });
            if (authErr) throw new Error('Member added, but login failed: ' + authErr.message);

            closeModal('member-modal');
            alert(`Member Login Created!\n\nName: ${payload.full_name}\nUsername: ${rawUsername}\nPassword: ${password}\nRole: ${role}`);
            await refreshData();
            return;
        }

        closeModal('member-modal');
        toast('Member added!');
        await refreshData();
    } catch (err) {
        toast(err.message);
    } finally {
        btn.disabled = false;
    }
}

async function submitInstructor(e) {
    e.preventDefault();
    const { error } = await sb.from('instructor').upsert({
        id: 1,
        name: document.getElementById('i-name').value.trim(),
        designation: document.getElementById('i-desig').value.trim(),
        qualification: document.getElementById('i-qual').value.trim(),
        specialization: document.getElementById('i-spec').value.trim(),
        email: document.getElementById('i-email').value.trim(),
        phone: document.getElementById('i-phone').value.trim(),
        office_hours: document.getElementById('i-hours').value.trim(),
        bio: document.getElementById('i-bio').value.trim()
    });
    if (error) return toast(error.message);
    closeModal('instructor-modal');
    toast('Instructor updated!');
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
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": ''' }[c]));
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}
