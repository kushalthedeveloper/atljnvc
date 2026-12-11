(function () {
    const CFG = {
        SUPABASE_URL: 'https://vzhsptgkkucbjoioyuhn.supabase.co',
        SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6aHNwdGdra3VjYmpvaW95dWhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2OTQ5NzYsImV4cCI6MjExMjI3MDk3Nn0.7lF3C4qPqEADDyx8WinmIcgspt4AikT4osVjPjaKh60'
    };

    const sb = window.supabase ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;

    function esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": ''' }[c]));
    }

    function fmt(text) {
        return esc(text)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/\n/g, '<br>');
    }

    async function getLiveData() {
        if (!sb) return { notices: [], events: [], photos: [], videos: [], members: [], ideas: [], suggestions: [], followers: [], roles: [], socials: [] };
        const [n, ev, ph, vid, mem, hub, fol, inst, soc] = await Promise.all([
            sb.from('notices').select('*').order('created_at', { ascending: false }),
            sb.from('atl_events').select('*').order('created_at', { ascending: false }),
            sb.from('photos').select('*').order('created_at', { ascending: false }),
            sb.from('videos').select('*').order('created_at', { ascending: false }),
            sb.from('members').select('*').order('created_at', { ascending: true }),
            sb.from('ideas_suggestions').select('*').order('created_at', { ascending: false }),
            sb.from('atl_followers').select('*').order('created_at', { ascending: false }),
            sb.from('instructor').select('*').in('id', [1, 2]),
            sb.from('social_links').select('*').order('sort_order', { ascending: true })
        ]);
        const hubRows = hub.data || [];
        return {
            notices: n.data || [],
            events: ev.data || [],
            photos: ph.data || [],
            videos: vid.data || [],
            members: mem.data || [],
            ideas: hubRows.filter(x => x.kind === 'idea'),
            suggestions: hubRows.filter(x => x.kind === 'suggestion'),
            followers: fol.data || [],
            roles: inst.data || [],
            socials: soc.data || []
        };
    }

    function scoreTokens(text, keywords) {
        return keywords.some(k => text.includes(k));
    }

    async function answerQuestion(prompt) {
        const d = await getLiveData();
        const raw = String(prompt || '').trim();
        const q = raw.toLowerCase();

        if (!q || /^(hi|hello|hey|status|live|help)$/.test(q)) {
            return `**Live ATL Pulse (PM SHRI JNV Chittoor):**\n• **${d.notices.length}** Notices • **${d.events.length}** Events • **${d.photos.length}** Photos • **${d.videos.length}** Videos\n• **${d.ideas.length}** Ideas • **${d.suggestions.length}** Suggestions • **${d.members.length}** Members • **${d.followers.length}** Followers\nAsk any question about ATL kits/activities, why ATL exists, live events/photos/videos, or how to use **atlinnovators**.`;
        }

        // Direct record matches in live Supabase data
        const matchedMember = d.members.find(m =>
            (m.full_name && q.includes(String(m.full_name).toLowerCase())) ||
            (m.atl_id && q.includes(String(m.atl_id).toLowerCase()))
        );
        if (matchedMember) {
            return `**Live Member Record:** **${matchedMember.full_name}** (${matchedMember.atl_id}) — Class **${matchedMember.class_section}**, Type: **${matchedMember.member_type || 'Member'}**, Squad: **${matchedMember.squad}**, Project: **${matchedMember.project_title || 'ATL Prototype'}**.`;
        }

        const matchedEvent = d.events.find(e => e.title && q.includes(String(e.title).toLowerCase()));
        if (matchedEvent) {
            return `**Live Event (${matchedEvent.event_type}):** **${matchedEvent.title}** on **${matchedEvent.event_date}** at **${matchedEvent.venue_or_mode}**. ${matchedEvent.description}`;
        }

        const matchedPhoto = d.photos.find(p => p.title && q.includes(String(p.title).toLowerCase()));
        if (matchedPhoto) {
            return `**Live Photo:** **${matchedPhoto.title}** (${matchedPhoto.category}) — ${matchedPhoto.description || 'Uploaded to ATL gallery.'}`;
        }

        // What ATL includes / kits / tools / labs
        if (scoreTokens(q, ['include', 'includes', 'contain', 'kit', 'kits', 'equipment', 'tool', 'tools', 'material', 'machine', 'printer', 'sensor', 'microcontroller', 'tinker'])) {
            return `**What ATL Includes:**\n• **Hardware & Robotics:** Microcontrollers, motor drivers, wheels, chassis, and sensor modules.\n• **3D Printing & Fabrication:** 3D printer, filaments, hand tools, and rapid prototyping materials.\n• **Electronics & Coding:** Breadboards, jumper wires, soldering/testing gear, and embedded/software coding.\n• **Live Media:** Currently **${d.photos.length}** photos and **${d.videos.length}** videos are live on the portal.`;
        }

        // Why ATL exists
        if (scoreTokens(q, ['why atl', 'purpose', 'objective', 'benefit', 'importan', 'aim', 'reason', 'need atl'])) {
            return `**Why ATL Exists:** Atal Tinkering Labs give students hands-on space to build curiosity, creativity, design mindset, computational thinking, and real-world problem-solving skills—learning by building and testing working prototypes rather than only reading theory.`;
        }

        // What ATL is / JNV Chittoor context
        if (scoreTokens(q, ['what is atl', 'about atl', 'jnv chittoor', 'pm shri', 'navodaya', 'atlinnovators'])) {
            return `**atlinnovators (PM SHRI JNV Chittoor):** The official Atal Tinkering Lab & Innovative Hub portal for PM SHRI School Jawahar Navodaya Vidyalaya, Chittoor, Andhra Pradesh. It connects student squads, mentors, events, media galleries, and worldwide innovation ideas.`;
        }

        // ATL Activities & Squads
        if (scoreTokens(q, ['activit', 'do in atl', 'work in atl', 'project', 'robot', '3d', 'iot', 'arduino', 'drone', 'space', 'squad', 'workshop'])) {
            const photoTitles = d.photos.slice(0, 4).map(p => p.title).filter(Boolean).join(', ');
            return `**ATL Activities & Squads:** Students build prototypes across **Robotics & Automation**, **IoT & Smart Systems**, **3D Design & Fabrication**, and **AeroDrone & Space Tech**, and participate in workshops, Tinkerfests, hackathons, and ideathons.\n• **Live Photos (${d.photos.length}):** ${photoTitles || 'Check the Photos section'}\n• **Live Videos (${d.videos.length}):** Check the Videos section.`;
        }

        // Hackathons & Ideathons
        if (scoreTokens(q, ['hackathon', 'ideathon', 'event', 'events', 'compet', 'challenge', 'register'])) {
            if (!d.events.length) {
                return `**Hackathons & Ideathons:** No events are currently in the database (**0** live events). Group Leaders and Admins can publish one using **+ Hackathon / Ideathon**.`;
            }
            const lines = d.events.slice(0, 5).map(e => `• **${e.title}** [${e.event_type}] — ${e.event_date} (${e.venue_or_mode})`);
            return `**Live Events (${d.events.length}):**\n${lines.join('\n')}`;
        }

        // Notices & Updates
        if (scoreTokens(q, ['notice', 'notices', 'announc', 'update', 'updates', 'news', 'latest', 'happening'])) {
            const noticeLines = d.notices.slice(0, 4).map(n => `• **[${n.tag}] ${n.title}:** ${n.description}`);
            return `**Live Portal Status:**\n• **Notices (${d.notices.length}):** ${noticeLines.length ? '\n' + noticeLines.join('\n') : 'None posted yet.'}\n• **Events:** ${d.events.length} • **Photos:** ${d.photos.length} • **Ideas:** ${d.ideas.length} • **Followers:** ${d.followers.length}`;
        }

        // Photos & Videos listing
        if (scoreTokens(q, ['photo', 'photos', 'picture', 'gallery', 'video', 'videos', 'demo'])) {
            const pNames = d.photos.slice(0, 5).map(p => `${p.title} (${p.category})`).join(', ');
            const vNames = d.videos.slice(0, 5).map(v => v.title).join(', ');
            return `**Live Media Gallery:**\n• **Photos (${d.photos.length}):** ${pNames || 'None yet'}\n• **Videos (${d.videos.length}):** ${vNames || 'None yet'}`;
        }

        // Members, Roles, In-Charge, Facilitator
        if (scoreTokens(q, ['member', 'members', 'team', 'leader', 'chairman', 'treasur', 'incharge', 'in-charge', 'facilitator', 'mentor', 'who'])) {
            const inc = d.roles.find(r => Number(r.id) === 1);
            const fac = d.roles.find(r => Number(r.id) === 2);
            const mNames = d.members.slice(0, 6).map(m => `${m.full_name} (${m.member_type || 'Member'})`).join(', ');
            return `**ATL Team & Leadership:**\n• **ATL In-Charge:** ${inc ? `${inc.name} (${inc.designation})` : 'Not set yet'}\n• **ATL Facilitator:** ${fac ? `${fac.name} (${fac.designation})` : 'Not set yet'}\n• **Members (${d.members.length}):** ${mNames || 'None added yet'}`;
        }

        // Ideas, Suggestions, Follow, Socials, Login
        if (scoreTokens(q, ['idea', 'ideas', 'innovat', 'suggest', 'feedback', 'follow', 'follower', 'insta', 'youtube', 'social', 'login', 'sign in', 'website', 'how'])) {
            const socials = d.socials.map(s => `${s.platform}: ${s.handle_or_label}`).join(' | ');
            return `**atlinnovators Portal Guide (Live):**\n• **Ideas Hub:** **${d.ideas.length}** global ideas submitted; **${d.suggestions.length}** suggestions in Suggestion Box.\n• **Follow & Socials:** **${d.followers.length}** followers subscribed${socials ? ` • ${socials}` : ''}.\n• **Login & Roles:** Sign in via **Login** with your username and password to access Student, Group Leader, or Admin tools.`;
        }

        // Conversational dynamic answer for any other phrasing
        return `**Live ATL AI Answer for "${raw}":**\nRight now **atlinnovators** has **${d.notices.length}** notices, **${d.events.length}** events, **${d.photos.length}** photos, **${d.videos.length}** videos, **${d.ideas.length}** ideas, **${d.members.length}** members, and **${d.followers.length}** followers.\nAsk me specifics like *"What does ATL include?"*, *"Why ATL?"*, *"List events and photos"*, *"Who are the members?"*, or *"How do I submit an idea?"*`;
    }

    function mountAI() {
        if (document.getElementById('atl-side-ai')) return;
        const wrap = document.createElement('div');
        wrap.id = 'atl-side-ai';
        wrap.innerHTML = `
            <button id="ai-open-btn" type="button" style="position:fixed;right:18px;bottom:18px;z-index:60;background:#0f172a;color:#fff;border:1px solid #0f766e;border-radius:999px;padding:0.75rem 1.15rem;font-weight:800;font-size:0.8rem;cursor:pointer;box-shadow:0 10px 25px rgba(15,23,42,0.35);">
                ● ATL Helping AI
            </button>
            <aside id="ai-panel" style="position:fixed;top:64px;right:0;height:calc(100vh - 64px);width:min(370px,92vw);z-index:65;background:#ffffff;border-left:1px solid #cbd5e1;box-shadow:-12px 0 32px rgba(15,23,42,0.18);transform:translateX(0);transition:transform 0.2s ease;display:flex;flex-direction:column;">
                <div style="background:linear-gradient(135deg,#0f172a,#0f766e);color:#fff;padding:0.9rem 1.1rem;display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <div style="font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#5eead4;">Real-Time Live AI</div>
                        <div style="font-weight:800;font-size:0.95rem;">ATL Helping AI</div>
                    </div>
                    <button id="ai-close-btn" type="button" title="Minimize AI" style="background:rgba(255,255,255,0.16);color:#fff;border:none;border-radius:0.5rem;padding:0.3rem 0.65rem;font-weight:800;cursor:pointer;">✕</button>
                </div>
                <div id="ai-live-bar" style="padding:0.45rem 1rem;background:#ecfdf5;border-bottom:1px solid #a7f3d0;font-size:11px;font-weight:700;color:#065f46;">Real-time Supabase stream connected</div>
                <div style="padding:0.55rem 0.9rem;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;flex-wrap:wrap;gap:0.35rem;">
                    <button type="button" class="ai-q" data-q="What does ATL include?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;border-radius:999px;padding:0.2rem 0.55rem;cursor:pointer;">What ATL Includes</button>
                    <button type="button" class="ai-q" data-q="Why ATL?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;border-radius:999px;padding:0.2rem 0.55rem;cursor:pointer;">Why ATL?</button>
                    <button type="button" class="ai-q" data-q="What ATL activities happen?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;border-radius:999px;padding:0.2rem 0.55rem;cursor:pointer;">ATL Activities</button>
                    <button type="button" class="ai-q" data-q="Latest notices and events" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;border-radius:999px;padding:0.2rem 0.55rem;cursor:pointer;">Live Updates</button>
                </div>
                <div id="ai-msgs" style="flex:1;overflow-y:auto;padding:0.9rem;display:flex;flex-direction:column;gap:0.65rem;font-size:0.8rem;background:#f8fafc;"></div>
                <form id="ai-form" style="padding:0.75rem;background:#fff;border-top:1px solid #e2e8f0;display:flex;gap:0.45rem;">
                    <input id="ai-input" type="text" required placeholder="Ask any question about ATL or website..." style="flex:1;padding:0.55rem 0.7rem;border:1px solid #cbd5e1;border-radius:0.7rem;font-size:0.8rem;">
                    <button type="submit" style="background:#0f766e;color:#fff;font-weight:800;font-size:0.78rem;padding:0.55rem 0.85rem;border:none;border-radius:0.7rem;cursor:pointer;">Ask</button>
                </form>
            </aside>
        `;
        document.body.appendChild(wrap);

        const panel = document.getElementById('ai-panel');
        const openBtn = document.getElementById('ai-open-btn');
        const closeBtn = document.getElementById('ai-close-btn');
        const form = document.getElementById('ai-form');
        const input = document.getElementById('ai-input');
        const msgs = document.getElementById('ai-msgs');
        const liveBar = document.getElementById('ai-live-bar');

        openBtn.addEventListener('click', () => { panel.style.transform = 'translateX(0)'; input.focus(); });
        closeBtn.addEventListener('click', () => { panel.style.transform = 'translateX(100%)'; });

        const ask = async (qText) => {
            const clean = String(qText || '').trim();
            if (!clean) return;
            msgs.innerHTML += `<div style="align-self:flex-end;max-width:85%;background:#0f766e;color:#fff;border-radius:0.85rem;padding:0.55rem 0.75rem;">${esc(clean)}</div>`;
            msgs.scrollTop = msgs.scrollHeight;
            const reply = await answerQuestion(clean);
            msgs.innerHTML += `<div style="align-self:flex-start;max-width:92%;background:#fff;border:1px solid #e2e8f0;color:#1e293b;border-radius:0.85rem;padding:0.65rem 0.8rem;line-height:1.45;">${fmt(reply)}</div>`;
            msgs.scrollTop = msgs.scrollHeight;
        };

        answerQuestion('').then(welcome => {
            msgs.innerHTML = `<div style="background:#fff;border:1px solid #e2e8f0;color:#1e293b;border-radius:0.85rem;padding:0.65rem 0.8rem;line-height:1.45;">${fmt(welcome)}</div>`;
        });

        if (sb && typeof sb.channel === 'function') {
            sb.channel('atlinnovators-realtime-ai')
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notices' }, p => { if (liveBar && p.new) liveBar.textContent = `Live: New notice "${p.new.title}"`; })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'atl_events' }, p => { if (liveBar && p.new) liveBar.textContent = `Live: New ${p.new.event_type} "${p.new.title}"`; })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' }, p => { if (liveBar && p.new) liveBar.textContent = `Live: Photo "${p.new.title}" uploaded`; })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ideas_suggestions' }, p => { if (liveBar && p.new) liveBar.textContent = `Live: New ${p.new.kind} "${p.new.title}"`; })
                .subscribe();
        }

        wrap.querySelectorAll('.ai-q').forEach(btn => btn.addEventListener('click', () => { panel.style.transform = 'translateX(0)'; ask(btn.getAttribute('data-q')); }));
        form.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; ask(v); });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAI);
    else mountAI();
})();
