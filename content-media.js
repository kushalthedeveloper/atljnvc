let photoFilter = 'All';
let eventFilter = 'All';

async function refreshData() {
    const sb = window.atlSb;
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

    const d = window.atlDb;
    d.notices = n.data || [];
    d.photos = p.data || [];
    d.videos = v.data || [];
    const roleRows = rolesRes.data || [];
    d.incharge = roleRows.find(r => Number(r.id) === 1) || null;
    d.facilitator = roleRows.find(r => Number(r.id) === 2) || null;
    d.members = m.data || [];
    if (mt.data && mt.data.length) d.memberTypes = mt.data;
    d.events = ev.data || [];
    d.followers = fol.data || [];
    if (soc.data && soc.data.length) d.socialLinks = soc.data;
    const allHub = hub.data || [];
    d.ideas = allHub.filter(x => x.kind === 'idea');
    d.suggestions = allHub.filter(x => x.kind === 'suggestion');

    if (typeof syncMemberTypeDropdowns === 'function') syncMemberTypeDropdowns();
    if (typeof updateRoleUI === 'function') updateRoleUI();
    renderAll();
}

function renderAll() {
    const d = window.atlDb;
    document.getElementById('count-followers').textContent = d.followers.length;
    document.getElementById('follower-badge-count').textContent = d.followers.length;
    document.getElementById('count-events').textContent = d.events.length;
    document.getElementById('count-photos').textContent = d.photos.length;
    document.getElementById('count-ideas').textContent = d.ideas.length;
    renderNotices(); renderFollowers(); renderSocialLinks(); renderEvents(); renderPhotos(); renderVideos();
    if (typeof renderIdeas === 'function') renderIdeas();
    if (typeof renderSuggestions === 'function') renderSuggestions();
    if (typeof renderRoleCard === 'function') {
        renderRoleCard('incharge-box', d.incharge, 'ATL In-Charge', 'incharge');
        renderRoleCard('facilitator-box', d.facilitator, 'ATL Facilitator', 'facilitator');
    }
    if (typeof renderLeaders === 'function') renderLeaders();
    if (typeof renderMembers === 'function') renderMembers();
}

function renderNotices() {
    const box = document.getElementById('notices-box');
    const isAdmin = window.atlProfile?.role === 'admin';
    const list = window.atlDb.notices;
    box.innerHTML = list.length ? list.map(n => `<div class="py-2.5 flex justify-between gap-2"><div><span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-800">${esc(n.tag)}</span><p class="text-xs font-bold text-slate-900 mt-1">${esc(n.title)}</p><p class="text-[11px] text-slate-500">${esc(n.description)}</p></div>${isAdmin ? `<button type="button" onclick="deleteNotice('${n.id}')" class="text-xs text-rose-500 font-bold">X</button>` : ''}</div>`).join('') : '<p class="py-6 text-center text-xs text-slate-400">No announcements posted yet.</p>';
}

function openNoticeModal() { document.getElementById('notice-modal').classList.remove('hidden'); }
async function submitNotice(e) {
    e.preventDefault();
    const { error } = await window.atlSb.from('notices').insert([{ title: document.getElementById('n-title').value.trim(), tag: document.getElementById('n-tag').value, description: document.getElementById('n-desc').value.trim() }]);
    if (error) return toast(error.message);
    closeModal('notice-modal'); toast('Notice posted!'); await refreshData();
}
async function deleteNotice(id) { await window.atlSb.from('notices').delete().eq('id', id); toast('Notice deleted.'); await refreshData(); }

async function submitFollow(e) {
    e.preventDefault();
    const { error } = await window.atlSb.from('atl_followers').upsert({
        name: document.getElementById('fol-name').value.trim(),
        email: document.getElementById('fol-email').value.trim().toLowerCase(),
        notify_events: document.getElementById('fol-events').checked,
        notify_photos: document.getElementById('fol-photos').checked,
        notify_ideas: document.getElementById('fol-ideas').checked
    }, { onConflict: 'email' });
    if (error) return toast(error.message);
    e.target.reset(); toast('Following atlinnovators for reminders!'); await refreshData();
}

function enableBrowserReminders() {
    if (!('Notification' in window)) return toast('Notifications not supported.');
    Notification.requestPermission().then(p => toast(p === 'granted' ? 'Browser reminders enabled!' : 'Allow notifications in browser settings.'));
}

function renderFollowers() {
    const box = document.getElementById('followers-list');
    const list = window.atlDb.followers;
    if (box) box.innerHTML = list.length ? list.map(f => `<div class="py-1.5 flex justify-between"><span>${esc(f.name || 'Follower')}</span><span class="text-slate-500">${esc(f.email)}</span></div>`).join('') : '<p class="py-2 text-slate-400">No followers yet.</p>';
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
    const isAdmin = window.atlProfile?.role === 'admin';
    if (!grid) return;
    grid.innerHTML = window.atlDb.socialLinks.map(s => {
        const isDbRow = !String(s.id).startsWith('default-');
        return `<div class="bg-slate-900/90 border border-teal-700/50 rounded-2xl p-5 flex flex-col justify-between gap-3"><div class="flex items-start justify-between gap-2"><div><span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-teal-500/20 text-teal-300">${esc(s.platform)}</span><h4 class="font-bold text-white text-base mt-2">${esc(s.handle_or_label)}</h4></div>${isAdmin && isDbRow ? `<button type="button" onclick="deleteSocialLink('${s.id}')" class="text-xs text-rose-400 font-bold">Remove</button>` : ''}</div><div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-xl">Follow ${esc(s.platform)}</a>${isAdmin ? `<button type="button" onclick="prefillSocialForm('${esc(s.platform)}', '${esc(s.handle_or_label)}', '${esc(s.url)}')" class="text-[11px] text-teal-300 font-bold">Edit</button>` : ''}</div></div>`;
    }).join('');
}

function openSocialModal() {
    document.getElementById('soc-platform').value = 'Instagram';
    const ig = window.atlDb.socialLinks.find(x => x.platform.toLowerCase().includes('insta'));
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
    if (list) list.innerHTML = window.atlDb.socialLinks.map(s => `<div class="flex justify-between bg-slate-50 border rounded-xl px-3 py-2 text-xs"><span><strong>${esc(s.platform)}:</strong> ${esc(s.handle_or_label)}</span><button type="button" onclick="prefillSocialForm('${esc(s.platform)}', '${esc(s.handle_or_label)}', '${esc(s.url)}')" class="text-indigo-600 font-bold">Edit</button></div>`).join('');
}

async function submitSocialLink(e) {
    e.preventDefault();
    const platform = document.getElementById('soc-platform').value.trim();
    const handle = document.getElementById('soc-handle').value.trim();
    const finalUrl = buildSocialUrl(platform, handle, document.getElementById('soc-url').value.trim());
    const existing = window.atlDb.socialLinks.find(x => !String(x.id).startsWith('default-') && x.platform.toLowerCase() === platform.toLowerCase());
    const { error } = existing
        ? await window.atlSb.from('social_links').update({ handle_or_label: handle, url: finalUrl }).eq('id', existing.id)
        : await window.atlSb.from('social_links').insert([{ platform, handle_or_label: handle, url: finalUrl, sort_order: window.atlDb.socialLinks.length + 1 }]);
    if (error) return toast(error.message);
    toast('Follow link saved!'); await refreshData(); renderAdminSocialList();
}

async function deleteSocialLink(id) { await window.atlSb.from('social_links').delete().eq('id', id); toast('Removed.'); await refreshData(); renderAdminSocialList(); }

function setEventFilter(type, btn) {
    eventFilter = type;
    document.querySelectorAll('.ev-pill').forEach(b => { b.classList.remove('active'); b.classList.add('text-slate-600'); });
    btn.classList.add('active'); btn.classList.remove('text-slate-600');
    renderEvents();
}

function renderEvents() {
    const grid = document.getElementById('events-grid');
    const canManage = window.atlProfile?.role === 'admin' || window.atlProfile?.role === 'group_leader';
    const items = eventFilter === 'All' ? window.atlDb.events : window.atlDb.events.filter(e => e.event_type === eventFilter);
    grid.innerHTML = items.length ? items.map(ev => `<div class="glass-card p-6 flex flex-col justify-between"><div><div class="flex justify-between"><span class="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">${esc(ev.event_type)}</span>${canManage ? `<button type="button" onclick="deleteEvent('${ev.id}')" class="text-xs text-rose-600 font-bold">Delete</button>` : ''}</div><h3 class="font-extrabold text-slate-900 text-lg mt-3">${esc(ev.title)}</h3><p class="text-xs text-slate-600 mt-1.5">${esc(ev.description)}</p></div><div class="mt-4 pt-3 border-t text-xs text-slate-500 flex justify-between"><span>${esc(ev.event_date)} • ${esc(ev.venue_or_mode)}</span>${ev.link_url ? `<a href="${esc(ev.link_url)}" target="_blank" rel="noopener noreferrer" class="font-bold text-teal-700">Open</a>` : ''}</div></div>`).join('') : '<div class="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed text-xs text-slate-500">No events posted yet.</div>';
}

function openEventModal() { document.getElementById('event-modal').classList.remove('hidden'); }
async function submitEvent(e) {
    e.preventDefault();
    const { error } = await window.atlSb.from('atl_events').insert([{
        event_type: document.getElementById('ev-type').value, title: document.getElementById('ev-title').value.trim(),
        event_date: document.getElementById('ev-date').value.trim(), venue_or_mode: document.getElementById('ev-venue').value.trim(),
        link_url: document.getElementById('ev-link').value.trim() || null, description: document.getElementById('ev-desc').value.trim()
    }]);
    if (error) return toast(error.message);
    closeModal('event-modal'); toast('Event published!'); await refreshData();
}
async function deleteEvent(id) { await window.atlSb.from('atl_events').delete().eq('id', id); toast('Deleted.'); await refreshData(); }

function setPhotoFilter(cat, btn) {
    photoFilter = cat;
    document.querySelectorAll('.filter-pill').forEach(b => { b.classList.remove('active'); b.classList.add('text-slate-600'); });
    btn.classList.add('active'); btn.classList.remove('text-slate-600');
    renderPhotos();
}

function renderPhotos() {
    const grid = document.getElementById('photos-grid');
    const canDelete = window.atlProfile?.role === 'admin' || window.atlProfile?.role === 'group_leader';
    const items = photoFilter === 'All' ? window.atlDb.photos : window.atlDb.photos.filter(p => p.category === photoFilter);
    grid.innerHTML = items.length ? items.map(p => `<div class="glass-card overflow-hidden flex flex-col"><div onclick="viewPhoto('${p.id}')" class="relative h-52 bg-slate-900 cursor-pointer overflow-hidden"><img src="${esc(p.image_url)}" alt="${esc(p.title)}" class="w-full h-full object-cover">${canDelete ? `<button type="button" onclick="event.stopPropagation(); deletePhoto('${p.id}')" class="absolute top-3 right-3 bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">Delete</button>` : ''}</div><div class="p-4"><h3 class="font-bold text-slate-900 text-sm">${esc(p.title)}</h3><p class="text-xs text-slate-500 mt-1">${esc(p.description || '')}</p></div></div>`).join('') : '<div class="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed text-xs text-slate-500">No photos in this category yet.</div>';
}

function renderVideos() {
    const grid = document.getElementById('videos-grid');
    const canDelete = window.atlProfile?.role === 'admin' || window.atlProfile?.role === 'group_leader';
    grid.innerHTML = window.atlDb.videos.length ? window.atlDb.videos.map(v => {
        const thumb = v.thumbnail_url || ytThumb(v.video_url) || 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=800&q=80';
        return `<div class="glass-card overflow-hidden flex flex-col"><div onclick="viewVideo('${v.id}')" class="relative h-48 bg-slate-900 cursor-pointer flex items-center justify-center"><img src="${esc(thumb)}" class="w-full h-full object-cover opacity-80"><span class="absolute bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-full">Play</span>${canDelete ? `<button type="button" onclick="event.stopPropagation(); deleteVideo('${v.id}')" class="absolute top-3 right-3 bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">Delete</button>` : ''}</div><div class="p-4"><span class="text-[10px] font-extrabold uppercase text-indigo-600">${esc(v.team)}</span><h3 class="font-bold text-slate-900 text-sm mt-0.5">${esc(v.title)}</h3><p class="text-xs text-slate-500 mt-1">${esc(v.description || '')}</p></div></div>`;
    }).join('') : '<div class="col-span-full py-12 text-center bg-slate-50 rounded-2xl border border-dashed text-xs text-slate-500">No videos added yet.</div>';
}

function triggerPhotoUpload() { if (!window.atlUser) { toast('Please log in first.'); return openLoginModal(); } openPhotoModal(); }
function openPhotoModal() { document.getElementById('photo-modal').classList.remove('hidden'); }
function openVideoModal() { document.getElementById('video-modal').classList.remove('hidden'); }

async function uploadToBucket(file, folder) {
    const path = `${folder}/${Date.now()}.${file.name.split('.').pop()}`;
    const { error } = await window.atlSb.storage.from(ATL_CONFIG.BUCKET).upload(path, file);
    if (error) throw error;
    return window.atlSb.storage.from(ATL_CONFIG.BUCKET).getPublicUrl(path).data.publicUrl;
}

async function submitPhoto(e) {
    e.preventDefault();
    const file = document.getElementById('p-file').files[0];
    let url = document.getElementById('p-url').value.trim();
    if (file) url = await uploadToBucket(file, 'photos');
    const { error } = await window.atlSb.from('photos').insert([{
        title: document.getElementById('p-title').value.trim(), category: document.getElementById('p-cat').value,
        image_url: url, description: document.getElementById('p-desc').value.trim(),
        uploaded_by: window.atlProfile?.full_name || getDisplayUsername(window.atlUser.email)
    }]);
    if (error) return toast(error.message);
    closeModal('photo-modal'); toast('Photo uploaded!'); await refreshData();
}

async function submitVideo(e) {
    e.preventDefault();
    const file = document.getElementById('v-file').files[0];
    let url = document.getElementById('v-url').value.trim();
    url = file ? await uploadToBucket(file, 'videos') : toYtEmbed(url);
    const { error } = await window.atlSb.from('videos').insert([{
        title: document.getElementById('v-title').value.trim(), team: document.getElementById('v-team').value.trim(),
        video_url: url, thumbnail_url: ytThumb(url), description: document.getElementById('v-desc').value.trim()
    }]);
    if (error) return toast(error.message);
    closeModal('video-modal'); toast('Video published!'); await refreshData();
}

async function deletePhoto(id) { await window.atlSb.from('photos').delete().eq('id', id); toast('Photo deleted.'); await refreshData(); }
async function deleteVideo(id) { await window.atlSb.from('videos').delete().eq('id', id); toast('Video deleted.'); await refreshData(); }

function viewPhoto(id) {
    const p = window.atlDb.photos.find(x => x.id === id);
    if (!p) return;
    document.getElementById('viewer-video-wrap').classList.add('hidden');
    const img = document.getElementById('viewer-img');
    img.src = p.image_url; img.classList.remove('hidden');
    document.getElementById('viewer-title').textContent = p.title;
    document.getElementById('viewer-sub').textContent = p.description || '';
    document.getElementById('viewer-modal').classList.remove('hidden');
}

function viewVideo(id) {
    const v = window.atlDb.videos.find(x => x.id === id);
    if (!v) return;
    document.getElementById('viewer-img').classList.add('hidden');
    document.getElementById('viewer-video-wrap').classList.remove('hidden');
    const iframe = document.getElementById('viewer-iframe');
    const vid = document.getElementById('viewer-vid');
    if (v.video_url.includes('youtube.com/embed/')) { vid.classList.add('hidden'); iframe.src = v.video_url; iframe.classList.remove('hidden'); }
    else { iframe.classList.add('hidden'); vid.src = v.video_url; vid.classList.remove('hidden'); }
    document.getElementById('viewer-title').textContent = v.title;
    document.getElementById('viewer-sub').textContent = v.description || '';
    document.getElementById('viewer-modal').classList.remove('hidden');
}

function closeViewer() { document.getElementById('viewer-iframe').src = ''; document.getElementById('viewer-vid').pause(); closeModal('viewer-modal'); }
function toYtEmbed(url) {
    if (url.includes('watch?v=')) return 'https://www.youtube.com/embed/' + url.split('v=')[1].split('&')[0];
    if (url.includes('youtu.be/')) return 'https://www.youtube.com/embed/' + url.split('youtu.be/')[1].split('?')[0];
    return url;
}
function ytThumb(url) {
    const m = (url || '').match(/(?:embed\/|v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : '';
}
