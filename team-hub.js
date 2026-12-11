function syncMemberTypeDropdowns() {
    const mTypeSelect = document.getElementById('m-type');
    const filterSelect = document.getElementById('type-filter-select');
    const names = window.atlDb.memberTypes.map(t => t.type_name);
    if (mTypeSelect) mTypeSelect.innerHTML = names.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
    if (filterSelect) filterSelect.innerHTML = `<option value="All">All Member Types</option>` + names.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
}

function renderIdeas() {
    const wall = document.getElementById('ideas-wall');
    const isAdmin = window.atlProfile?.role === 'admin';
    const ideas = window.atlDb.ideas;
    wall.innerHTML = ideas.length ? ideas.map(item => `<div class="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 flex flex-col justify-between"><div><div class="flex justify-between"><span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-amber-400/20 text-amber-300">${esc(item.category || 'Innovation')}</span>${isAdmin ? `<button type="button" onclick="deleteHubItem('${item.id}')" class="text-[11px] text-rose-400 font-bold">Delete</button>` : ''}</div><h4 class="font-bold text-white text-base mt-2">${esc(item.title)}</h4><p class="text-xs text-slate-300 mt-1.5">${esc(item.details)}</p></div><div class="mt-4 pt-3 border-t border-slate-700 text-[11px] text-teal-300 flex justify-between"><span>${esc(item.contributor_name)}</span><span>${esc(item.location_or_role || 'Worldwide')}</span></div></div>`).join('') : '<p class="col-span-full py-10 text-center text-xs text-slate-400 bg-slate-800/60 rounded-2xl border border-slate-700">No ideas submitted yet.</p>';
}

function renderSuggestions() {
    const list = document.getElementById('suggestions-list');
    const isAdmin = window.atlProfile?.role === 'admin';
    const sugs = window.atlDb.suggestions;
    list.innerHTML = sugs.length ? sugs.map(s => `<div class="bg-slate-50 border rounded-2xl p-4 flex justify-between gap-3"><div><h4 class="font-bold text-slate-900 text-sm">${esc(s.title)} <span class="text-xs text-teal-700 font-normal">• ${esc(s.contributor_name)}</span></h4><p class="text-xs text-slate-600 mt-1">${esc(s.details)}</p></div>${isAdmin ? `<button type="button" onclick="deleteHubItem('${s.id}')" class="text-xs text-rose-600 font-bold">Delete</button>` : ''}</div>`).join('') : '<p class="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed">No suggestions yet.</p>';
}

async function submitIdea(e) {
    e.preventDefault();
    const { error } = await window.atlSb.from('ideas_suggestions').insert([{
        kind: 'idea', contributor_name: document.getElementById('idea-name').value.trim(),
        location_or_role: document.getElementById('idea-location').value.trim(), category: document.getElementById('idea-domain').value,
        title: document.getElementById('idea-title').value.trim(), details: document.getElementById('idea-desc').value.trim()
    }]);
    if (error) return toast(error.message);
    e.target.reset(); toast('Idea submitted!'); await refreshData();
}

async function submitSuggestion(e) {
    e.preventDefault();
    const { error } = await window.atlSb.from('ideas_suggestions').insert([{
        kind: 'suggestion', contributor_name: document.getElementById('sug-name').value.trim(),
        location_or_role: 'Suggestion Box', category: 'Feedback',
        title: document.getElementById('sug-subject').value.trim(), details: document.getElementById('sug-text').value.trim()
    }]);
    if (error) return toast(error.message);
    e.target.reset(); toast('Suggestion sent!'); await refreshData();
}

async function deleteHubItem(id) { await window.atlSb.from('ideas_suggestions').delete().eq('id', id); toast('Removed.'); await refreshData(); }

function renderAvatar(name, photoUrl, sizeClass = 'w-12 h-12 text-lg', bgClass = 'bg-teal-700') {
    if (photoUrl) return `<img src="${esc(photoUrl)}" alt="${esc(name)}" class="${sizeClass} rounded-2xl object-cover border border-slate-200 shrink-0">`;
    return `<div class="${sizeClass} rounded-2xl ${bgClass} text-white font-extrabold flex items-center justify-center shrink-0">${esc((name || 'A').charAt(0).toUpperCase())}</div>`;
}

function renderRoleCard(containerId, person, roleHeading, roleKey) {
    const box = document.getElementById(containerId);
    if (!box) return;
    if (!person) { box.innerHTML = `<div class="glass-card p-6 text-center text-xs text-slate-500">${esc(roleHeading)} not added yet.</div>`; return; }
    box.innerHTML = `<div class="glass-card p-6 flex flex-col sm:flex-row gap-5 items-center h-full">${renderAvatar(person.name, person.photo_url, 'w-20 h-20 text-2xl', roleKey === 'facilitator' ? 'bg-cyan-700' : 'bg-teal-700')}<div class="flex-1"><span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-teal-50 text-teal-800">${esc(roleHeading)} • ${esc(person.qualification)}</span><h3 class="text-lg font-extrabold text-slate-900 mt-1">${esc(person.name)}</h3><p class="text-xs font-semibold text-teal-700">${esc(person.designation)} • ${esc(person.specialization)}</p><p class="text-xs text-slate-600 mt-2">${esc(person.bio)}</p><p class="text-[11px] font-semibold text-slate-700 mt-2">${esc(person.email)} • ${esc(person.phone)} • ${esc(person.office_hours)}</p></div></div>`;
}

function openRoleProfileModal(roleKey) {
    const isFac = roleKey === 'facilitator';
    const person = (isFac ? window.atlDb.facilitator : window.atlDb.incharge) || {};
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
    if (file && typeof uploadToBucket === 'function') photoUrl = await uploadToBucket(file, 'avatars');
    const { error } = await window.atlSb.from('instructor').upsert({
        id: recordId, name: document.getElementById('rp-name').value.trim(),
        designation: document.getElementById('rp-desig').value.trim(), photo_url: photoUrl || null,
        qualification: document.getElementById('rp-qual').value.trim(), specialization: document.getElementById('rp-spec').value.trim(),
        email: document.getElementById('rp-email').value.trim(), phone: document.getElementById('rp-phone').value.trim(),
        office_hours: document.getElementById('rp-hours').value.trim(), bio: document.getElementById('rp-bio').value.trim()
    });
    if (error) return toast(error.message);
    closeModal('role-profile-modal'); toast('Profile saved!'); await refreshData();
}

function openTypeModal() {
    document.getElementById('existing-types-chips').innerHTML = window.atlDb.memberTypes.map(t => `<span class="text-[11px] font-bold bg-slate-100 px-2.5 py-1 rounded-lg">${esc(t.type_name)}</span>`).join('');
    document.getElementById('type-modal').classList.remove('hidden');
}

async function submitMemberType(e) {
    e.preventDefault();
    const typeName = document.getElementById('mt-name').value.trim();
    const { error } = await window.atlSb.from('member_types').insert([{ type_name: typeName, is_leader: document.getElementById('mt-leader').checked }]);
    if (error) return toast(error.message);
    closeModal('type-modal'); toast(`Added "${typeName}"!`); await refreshData();
}

function getMemberTypeLabel(m) { return m.member_type || (m.is_group_leader ? 'Group Leader' : 'Student Member'); }
function isFeaturedLeadershipType(t) {
    const found = window.atlDb.memberTypes.find(x => x.type_name === t);
    if (found) return !!found.is_leader;
    return /leader|chairman|treasur|head|captain/i.test(t || '');
}

function renderLeaders() {
    const grid = document.getElementById('leaders-grid');
    const leaders = window.atlDb.members.filter(m => m.is_group_leader || isFeaturedLeadershipType(getMemberTypeLabel(m)));
    grid.innerHTML = leaders.length ? leaders.map(l => `<div class="glass-card p-5 border-t-4 border-t-amber-400"><span class="text-[10px] font-extrabold uppercase text-amber-800 bg-amber-100 px-2 py-0.5 rounded">${esc(getMemberTypeLabel(l))}</span><div class="flex items-center gap-3 mt-3">${renderAvatar(l.full_name, l.photo_url, 'w-12 h-12 text-base')}<div><h3 class="font-bold text-slate-900 text-base">${esc(l.full_name)}</h3><p class="text-xs text-slate-500">${esc(l.class_section)} • ${esc(l.atl_id)}</p></div></div><p class="text-xs font-semibold text-teal-700 mt-3">${esc(l.squad)}</p></div>`).join('') : '<div class="col-span-full glass-card p-6 text-center text-xs text-slate-500">No leadership roles added yet.</div>';
}

function renderMembers() {
    const tbody = document.getElementById('members-tbody');
    const q = document.getElementById('search-input').value.toLowerCase().trim();
    const tf = document.getElementById('type-filter-select').value;
    const canEdit = window.atlProfile?.role === 'admin' || window.atlProfile?.role === 'group_leader';
    const list = window.atlDb.members.filter(m => {
        const mt = getMemberTypeLabel(m);
        return (tf === 'All' || mt === tf) && (!q || m.full_name.toLowerCase().includes(q) || m.atl_id.toLowerCase().includes(q) || mt.toLowerCase().includes(q));
    });
    tbody.innerHTML = list.length ? list.map(m => `<tr class="hover:bg-slate-50"><td class="py-3 px-4">${renderAvatar(m.full_name, m.photo_url, 'w-9 h-9 text-xs')}</td><td class="py-3 px-4 font-mono text-xs font-bold">${esc(m.atl_id)}</td><td class="py-3 px-4"><div class="font-bold">${esc(m.full_name)}</div><span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-800">${esc(getMemberTypeLabel(m))}</span></td><td class="py-3 px-4 text-xs">${esc(m.class_section)}</td><td class="py-3 px-4 text-xs">${esc(m.squad)}</td><td class="py-3 px-4 text-xs text-teal-700">${esc(m.project_title || '-')}</td><td class="py-3 px-4 text-xs">${(m.skills || []).join(', ')}</td>${canEdit ? `<td class="py-3 px-4 text-right"><button type="button" onclick="deleteMember('${m.id}')" class="text-xs font-bold text-rose-600">Remove</button></td>` : ''}</tr>`).join('') : '<tr><td colspan="8" class="py-10 text-center text-xs text-slate-400">No members found.</td></tr>';
}

function openMemberModal() {
    const next = String(window.atlDb.members.length + 1).padStart(2, '0');
    syncMemberTypeDropdowns();
    document.getElementById('m-id').value = `JNVC-ATL-${next}`;
    document.getElementById('m-username').value = `jnvc_atl${next}`;
    genPass();
    document.getElementById('provision-box').classList.toggle('hidden', window.atlProfile?.role !== 'admin');
    document.getElementById('member-modal').classList.remove('hidden');
}

function genPass() { document.getElementById('m-pass').value = 'ATL@' + Math.random().toString(36).slice(2, 8).toUpperCase(); }

async function submitMember(e) {
    e.preventDefault();
    const mType = document.getElementById('m-type').value;
    const isLeader = isFeaturedLeadershipType(mType);
    const photoFile = document.getElementById('m-photo-file').files[0];
    let photoUrl = document.getElementById('m-photo-url').value.trim();
    if (photoFile && typeof uploadToBucket === 'function') photoUrl = await uploadToBucket(photoFile, 'avatars');

    const payload = {
        atl_id: document.getElementById('m-id').value.trim(), full_name: document.getElementById('m-name').value.trim(),
        class_section: document.getElementById('m-class').value.trim(), squad: document.getElementById('m-squad').value,
        project_title: document.getElementById('m-project').value.trim(),
        skills: document.getElementById('m-skills').value.split(',').map(s => s.trim()).filter(Boolean),
        is_group_leader: isLeader, photo_url: photoUrl || null
    };

    let { error } = await window.atlSb.from('members').insert([{ ...payload, member_type: mType }]);
    if (error && error.message.includes('member_type')) ({ error } = await window.atlSb.from('members').insert([payload]));
    if (error) return toast(error.message);

    if (window.atlProfile?.role === 'admin' && document.getElementById('m-make-login').checked) {
        const rawUsername = document.getElementById('m-username').value.trim();
        const email = usernameToAuthEmail(rawUsername);
        const password = document.getElementById('m-pass').value;
        const role = isLeader ? 'group_leader' : document.getElementById('m-role').value;
        const tempSb = window.supabase.createClient(ATL_CONFIG.SUPABASE_URL, ATL_CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
        const { data: signUpData, error: authErr } = await tempSb.auth.signUp({ email, password, options: { data: { full_name: payload.full_name, role } } });
        if (authErr) return toast('Member saved, login error: ' + authErr.message);
        if (signUpData?.user?.id) await window.atlSb.from('profiles').upsert({ id: signUpData.user.id, email, full_name: payload.full_name, role });
        closeModal('member-modal');
        alert(`Login Created!\nUsername: ${rawUsername}\nPassword: ${password}\nRole: ${role}`);
        await refreshData();
        return;
    }
    closeModal('member-modal'); toast('Member added!'); await refreshData();
}

async function deleteMember(id) { await window.atlSb.from('members').delete().eq('id', id); toast('Member removed.'); await refreshData(); }
