(function () {
    const FALLBACK_CONFIG = {
        SUPABASE_URL: 'https://vzhsptgkkucbjoioyuhn.supabase.co',
        SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6aHNwdGdra3VjYmpvaW95dWhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2OTQ5NzYsImV4cCI6MjExMjI3MDk3Nn0.7lF3C4qPqEADDyx8WinmIcgspt4AikT4osVjPjaKh60'
    };

    const ROLE_PALETTES = [
        { name: 'Teal Vanguard', accent: '#0f766e', soft: '#f0fdfa', border: '#99f6e4', badgeBg: '#ccfbf1', badgeText: '#115e59', hero: 'linear-gradient(135deg, #0f172a 0%, #115e59 60%, #0f766e 100%)' },
        { name: 'Amber Command', accent: '#b45309', soft: '#fffbeb', border: '#fde68a', badgeBg: '#fef3c7', badgeText: '#92400e', hero: 'linear-gradient(135deg, #1e1b4b 0%, #78350f 65%, #b45309 100%)' },
        { name: 'Indigo Lab', accent: '#4338ca', soft: '#eef2ff', border: '#c7d2fe', badgeBg: '#e0e7ff', badgeText: '#3730a3', hero: 'linear-gradient(135deg, #0f172a 0%, #312e81 60%, #4338ca 100%)' },
        { name: 'Emerald Hub', accent: '#047857', soft: '#ecfdf5', border: '#a7f3d0', badgeBg: '#d1fae5', badgeText: '#065f46', hero: 'linear-gradient(135deg, #064e3b 0%, #065f46 60%, #047857 100%)' },
        { name: 'Rose Studio', accent: '#be123c', soft: '#fff1f2', border: '#fecdd3', badgeBg: '#ffe4e6', badgeText: '#9f1239', hero: 'linear-gradient(135deg, #18181b 0%, #881337 65%, #be123c 100%)' },
        { name: 'Cyan Systems', accent: '#0e7490', soft: '#ecfeff', border: '#a5f3fc', badgeBg: '#cffafe', badgeText: '#155e75', hero: 'linear-gradient(135deg, #0f172a 0%, #164e63 60%, #0e7490 100%)' }
    ];

    function getClient(explicitClient) {
        if (explicitClient) return explicitClient;
        if (window._atlSharedSb) return window._atlSharedSb;
        const cfg = window.ATL_CONFIG || FALLBACK_CONFIG;
        if (window.supabase && cfg) {
            window._atlSharedSb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
            return window._atlSharedSb;
        }
        return null;
    }

    function hashString(str) {
        let h = 2166136261;
        const s = String(str || 'Member');
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return Math.abs(h);
    }

    function getThemeForType(typeName) {
        return ROLE_PALETTES[hashString(typeName) % ROLE_PALETTES.length];
    }

    function getRoleCapabilities(typeName) {
        const lower = String(typeName || '').toLowerCase();
        if (lower.includes('treasur') || lower.includes('finance') || lower.includes('account')) {
            return {
                tagline: 'Resource, Kit & Budget Oversight Interface',
                widgets: ['Squad Resource Allocation', 'Upcoming Hackathons & Ideathons', 'Member Directory']
            };
        }
        if (lower.includes('chairman') || lower.includes('lead') || lower.includes('head') || lower.includes('captain') || lower.includes('leader')) {
            return {
                tagline: 'Leadership, Squad Coordination & Innovation Hub',
                widgets: ['Leadership & Squad Overview', 'Hackathons & Ideathons', 'Global Ideas & Suggestions']
            };
        }
        return {
            tagline: 'Prototype, Event & Innovation Workspace',
            widgets: ['My Squad & Peers', 'Hackathons & Ideathons', 'Submit Ideas & Suggestions']
        };
    }

    async function fetchLiveSnapshot(sb) {
        const client = getClient(sb);
        if (!client) {
            return { events: [], photos: [], videos: [], members: [], ideas: [], suggestions: [], notices: [], followers: [], roles: [], socials: [], memberTypes: [] };
        }

        const [evRes, phRes, vidRes, memRes, hubRes, notRes, folRes, instRes, socRes, mtRes] = await Promise.all([
            client.from('atl_events').select('*').order('created_at', { ascending: false }),
            client.from('photos').select('*').order('created_at', { ascending: false }),
            client.from('videos').select('*').order('created_at', { ascending: false }),
            client.from('members').select('*').order('created_at', { ascending: true }),
            client.from('ideas_suggestions').select('*').order('created_at', { ascending: false }),
            client.from('notices').select('*').order('created_at', { ascending: false }),
            client.from('atl_followers').select('*').order('created_at', { ascending: false }),
            client.from('instructor').select('*').in('id', [1, 2]),
            client.from('social_links').select('*').order('sort_order', { ascending: true }),
            client.from('member_types').select('*').order('created_at', { ascending: true })
        ]);

        const hubRows = hubRes.data || [];
        return {
            events: evRes.data || [],
            photos: phRes.data || [],
            videos: vidRes.data || [],
            members: memRes.data || [],
            ideas: hubRows.filter(x => x.kind === 'idea'),
            suggestions: hubRows.filter(x => x.kind === 'suggestion'),
            notices: notRes.data || [],
            followers: folRes.data || [],
            roles: instRes.data || [],
            socials: socRes.data || [],
            memberTypes: mtRes.data || []
        };
    }

    class ATLHelpingAI {
        constructor(roleName, sb) {
            this.roleName = roleName || 'ATL Explorer';
            this.sb = getClient(sb);
        }

        setRole(roleName) {
            this.roleName = roleName || 'ATL Explorer';
        }

        async askLive(prompt) {
            const live = await fetchLiveSnapshot(this.sb);
            const raw = String(prompt || '').trim();
            const q = raw.toLowerCase();

            const evCount = live.events.length;
            const phCount = live.photos.length;
            const vidCount = live.videos.length;
            const memCount = live.members.length;
            const ideaCount = live.ideas.length;
            const sugCount = live.suggestions.length;
            const notCount = live.notices.length;
            const folCount = live.followers.length;

            if (!q || q === 'hello' || q === 'hi' || q === 'hey') {
                return `**Live ATL Pulse:** Currently tracking **${notCount}** notices, **${evCount}** hackathons/ideathons, **${phCount}** photos, **${vidCount}** videos, **${ideaCount}** ideas, **${memCount}** members, and **${folCount}** followers. Ask me anything about **atlinnovators**, **ATL activities**, **why ATL exists**, **people/squads**, or **how to use this website**!`;
            }

            // 1. Direct match against live members, events, notices, ideas, or in-charge/facilitator
            const matchedMember = live.members.find(m =>
                q.includes(String(m.full_name || '').toLowerCase()) ||
                (m.atl_id && q.includes(String(m.atl_id).toLowerCase()))
            );
            if (matchedMember) {
                const mRole = matchedMember.member_type || (matchedMember.is_group_leader ? 'Group Leader' : 'Student Member');
                return `**Member Found:** **${matchedMember.full_name}** (${matchedMember.atl_id}) — Class **${matchedMember.class_section}**, Role: **${mRole}**, Squad: **${matchedMember.squad}**, Project: **${matchedMember.project_title || 'Active Prototype'}**.`;
            }

            const matchedEvent = live.events.find(ev => q.includes(String(ev.title || '').toLowerCase()));
            if (matchedEvent) {
                return `**${matchedEvent.event_type}: ${matchedEvent.title}** — Date: **${matchedEvent.event_date}**, Venue: **${matchedEvent.venue_or_mode}**. ${matchedEvent.description}`;
            }

            // 2. Why ATL / Purpose / Mission
            if (q.includes('why atl') || q.includes('purpose') || q.includes('objective') || q.includes('aim of atl') || q.includes('benefit') || q.includes('importance')) {
                return `**Why ATL Exists:** Atal Tinkering Labs (ATL) give school students a hands-on innovation workspace to build curiosity, creativity, design mindset, computational thinking, and real-world problem-solving skills. Instead of only memorizing theory, students prototype solutions using electronics, robotics, sensors, and 3D fabrication.`;
            }

            // 3. What is ATL / PM SHRI JNV Chittoor
            if (q.includes('what is atl') || q.includes('jnv chittoor') || q.includes('pm shri') || q.includes('about atl')) {
                return `**About PM SHRI JNV Chittoor ATL (atlinnovators):** This is the Atal Tinkering Lab & Innovative Hub of PM SHRI School Jawahar Navodaya Vidyalaya, Chittoor (Andhra Pradesh). Students across squads build robotics, IoT, drone/space, and 3D-printed prototypes and collaborate with innovators worldwide.`;
            }

            // 4. ATL Activities / Projects / Equipment / Squads
            if (q.includes('activit') || q.includes('project') || q.includes('robot') || q.includes('3d') || q.includes('iot') || q.includes('arduino') || q.includes('drone') || q.includes('tinker') || q.includes('squad')) {
                const recentPhotos = live.photos.slice(0, 3).map(p => p.title).join(', ');
                return `**ATL Activities & Squads:** Students work across four core squads—**Robotics & Automation**, **IoT & Smart Systems**, **3D Design & Fabrication**, and **AeroDrone & Space Tech**—building line-followers, sensor alarms, smart irrigation/energy monitors, and 3D-printed enclosures. Live media: **${phCount}** photos${recentPhotos ? ` (recent: *${recentPhotos}*)` : ''} and **${vidCount}** prototype videos.`;
            }

            // 5. Hackathons & Ideathons
            if (q.includes('hackathon') || q.includes('ideathon') || q.includes('event') || q.includes('compet') || q.includes('challenge')) {
                if (!evCount) {
                    return `**Hackathons & Ideathons:** There are currently **0** events posted. Leaders and Admins can click **+ Hackathon / Ideathon** anytime to publish a new event.`;
                }
                const list = live.events.slice(0, 3).map(e => `• **${e.title}** (${e.event_type} — ${e.event_date})`).join('\n');
                return `**Live Hackathons & Ideathons (${evCount}):**\n${list}`;
            }

            // 6. Notices & Announcements
            if (q.includes('notice') || q.includes('announc') || q.includes('update') || q.includes('news') || q.includes('latest')) {
                if (!notCount && !evCount) {
                    return `**Latest Updates:** No notices posted yet, with **${phCount}** gallery photos and **${ideaCount}** ideas in the hub. Use **Follow for Reminders** to get notified when new updates drop!`;
                }
                const topNotices = live.notices.slice(0, 3).map(n => `• **[${n.tag}] ${n.title}:** ${n.description}`).join('\n');
                return `**Latest ATL Notices (${notCount}):**\n${topNotices || 'No text notices yet.'}`;
            }

            // 7. In-Charge & Facilitator
            if (q.includes('incharge') || q.includes('in-charge') || q.includes('facilitator') || q.includes('teacher') || q.includes('mentor') || q.includes('sir') || q.includes('madam')) {
                const inc = live.roles.find(r => Number(r.id) === 1);
                const fac = live.roles.find(r => Number(r.id) === 2);
                const incText = inc ? `**ATL In-Charge:** ${inc.name} (${inc.designation}, ${inc.email})` : '**ATL In-Charge:** Not added yet';
                const facText = fac ? `**ATL Facilitator:** ${fac.name} (${fac.designation}, ${fac.email})` : '**ATL Facilitator:** Not added yet';
                return `${incText}\n${facText}`;
            }

            // 8. Innovative Hub & Suggestion Box
            if (q.includes('idea') || q.includes('innovat') || q.includes('suggest') || q.includes('feedback') || q.includes('submit')) {
                const latestIdea = live.ideas[0] ? ` Latest idea: **${live.ideas[0].title}** from ${live.ideas[0].location_or_role || 'Worldwide'}.` : '';
                return `**Innovative Hub & Suggestion Box:** Anyone worldwide can submit project ideas in the **Innovative Hub** (**${ideaCount}** ideas live) or lab feedback in the **Suggestion Box** (**${sugCount}** suggestions).${latestIdea}`;
            }

            // 9. Follow, Instagram, YouTube, Socials
            if (q.includes('follow') || q.includes('insta') || q.includes('youtube') || q.includes('yt') || q.includes('social') || q.includes('remind')) {
                const links = live.socials.map(s => `**${s.platform}:** ${s.handle_or_label}`).join(' • ');
                return `**Follow & Socials (${folCount} Followers):** Subscribe with your email in the **Follow** section for reminders, or follow our official pages: ${links || '@atlinnovators'}.`;
            }

            // 10. Login, Roles, Dashboard, Website Help
            if (q.includes('login') || q.includes('sign in') || q.includes('password') || q.includes('account') || q.includes('role') || q.includes('dashboard') || q.includes('website') || q.includes('help') || q.includes('how')) {
                const types = live.memberTypes.map(t => t.type_name).join(', ');
                return `**How to Use atlinnovators:**\n• **Login:** Click **Login** in the top bar and sign in with your assigned **Username** and **Password**.\n• **Roles (${memCount} members):** Available member types include **${types || 'ATL Chairman, ATL Treasury, Group Leader, Student Member'}**—each has its own unique dashboard on **Role Dashboards**.\n• **Public Features:** Anyone can explore Events, Photos, Videos, submit Ideas, send Suggestions, and Follow for reminders.`;
            }

            // Smart fallback combining live counts + helpful guidance
            return `Here is what I found for **"${raw}"** on **atlinnovators**:\n• **Live Lab Stats:** ${evCount} events, ${phCount} photos, ${vidCount} videos, ${ideaCount} ideas, ${memCount} members, ${folCount} followers.\n• **Ask me about:** *Why ATL exists*, *ATL activities & squads*, *Hackathons & Ideathons*, *Latest notices*, *ATL In-Charge & Facilitator*, *How to login*, or *How to submit an idea*.`;
        }
    }

    function formatBasicMarkdown(text) {
        return escapeHtml(text)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/\n/g, '<br>');
    }

    function mountSidePanelAI(contextRef = {}) {
        if (document.getElementById('atl-side-ai-root')) return;

        const client = getClient(contextRef.supabaseClient);
        const ai = new ATLHelpingAI(contextRef.roleName || 'ATL Explorer', client);

        const root = document.createElement('div');
        root.id = 'atl-side-ai-root';
        root.innerHTML = `
            <button id="atl-ai-fab" type="button" aria-label="Open ATL Helping AI"
                style="position:fixed;right:20px;bottom:20px;z-index:60;background:linear-gradient(135deg,#0f172a,#0f766e);color:#fff;border:1px solid rgba(255,255,255,0.25);border-radius:999px;padding:0.8rem 1.2rem;font-weight:800;font-size:0.82rem;box-shadow:0 12px 28px -6px rgba(15,23,42,0.5);cursor:pointer;display:flex;align-items:center;gap:0.5rem;">
                <span style="width:8px;height:8px;border-radius:999px;background:#34d399;display:inline-block;"></span>
                <span>ATL Helping AI</span>
            </button>

            <aside id="atl-ai-drawer"
                style="position:fixed;top:0;right:0;height:100vh;width:min(390px,94vw);z-index:70;background:#ffffff;border-left:1px solid #e2e8f0;box-shadow:-16px 0 40px -12px rgba(15,23,42,0.28);transform:translateX(0);transition:transform 0.25s ease;display:flex;flex-direction:column;">
                <div style="background:linear-gradient(135deg,#0f172a,#134e4a);color:#fff;padding:1rem 1.25rem;display:flex;align-items:center;justify-content:space-between;">
                    <div>
                        <div style="display:flex;align-items:center;gap:0.4rem;font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#5eead4;">
                            <span style="width:7px;height:7px;border-radius:999px;background:#34d399;display:inline-block;"></span>
                            <span>Real-Time Live AI • atlinnovators</span>
                        </div>
                        <h3 style="font-weight:800;font-size:1rem;margin-top:0.15rem;">ATL Helping AI</h3>
                    </div>
                    <button id="atl-ai-close" type="button" title="Close AI Panel" style="background:rgba(255,255,255,0.16);color:#fff;border:none;border-radius:0.5rem;padding:0.35rem 0.7rem;font-weight:800;cursor:pointer;">✕</button>
                </div>

                <div id="atl-ai-live-ticker" style="padding:0.45rem 1rem;background:#ecfdf5;border-bottom:1px solid #a7f3d0;font-size:11px;font-weight:700;color:#065f46;">
                    Live sync active • Ready to answer any question
                </div>

                <div style="padding:0.6rem 1rem;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;flex-wrap:wrap;gap:0.35rem;">
                    <button type="button" class="atl-ai-chip" data-q="Why ATL?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;color:#0f172a;padding:0.25rem 0.6rem;border-radius:999px;cursor:pointer;">Why ATL?</button>
                    <button type="button" class="atl-ai-chip" data-q="What ATL activities happen?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;color:#0f172a;padding:0.25rem 0.6rem;border-radius:999px;cursor:pointer;">ATL Activities</button>
                    <button type="button" class="atl-ai-chip" data-q="Latest notices and events" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;color:#0f172a;padding:0.25rem 0.6rem;border-radius:999px;cursor:pointer;">Live Events</button>
                    <button type="button" class="atl-ai-chip" data-q="How to use this website and login?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;color:#0f172a;padding:0.25rem 0.6rem;border-radius:999px;cursor:pointer;">Website Help</button>
                </div>

                <div id="atl-ai-messages" style="flex:1;overflow-y:auto;padding:1rem;display:flex;flex-direction:column;gap:0.75rem;font-size:0.82rem;background:#f8fafc;">
                    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:0.9rem;padding:0.75rem;color:#1e293b;line-height:1.45;">
                        Loading real-time ATL status...
                    </div>
                </div>

                <form id="atl-ai-form" style="padding:0.85rem;background:#ffffff;border-top:1px solid #e2e8f0;display:flex;gap:0.5rem;">
                    <input id="atl-ai-input" type="text" required placeholder="Ask anything about ATL, website, activities..."
                        style="flex:1;padding:0.6rem 0.75rem;border:1px solid #cbd5e1;border-radius:0.75rem;font-size:0.82rem;outline:none;">
                    <button type="submit" style="background:#0f766e;color:#fff;font-weight:800;font-size:0.8rem;padding:0.6rem 0.95rem;border:none;border-radius:0.75rem;cursor:pointer;">Send</button>
                </form>
            </aside>
        `;
        document.body.appendChild(root);

        const drawer = document.getElementById('atl-ai-drawer');
        const fab = document.getElementById('atl-ai-fab');
        const closeBtn = document.getElementById('atl-ai-close');
        const form = document.getElementById('atl-ai-form');
        const input = document.getElementById('atl-ai-input');
        const log = document.getElementById('atl-ai-messages');
        const ticker = document.getElementById('atl-ai-live-ticker');

        const openDrawer = () => {
            if (contextRef.roleName) ai.setRole(contextRef.roleName);
            drawer.style.transform = 'translateX(0)';
            input.focus();
        };
        const closeDrawer = () => {
            drawer.style.transform = 'translateX(100%)';
        };

        fab.addEventListener('click', openDrawer);
        closeBtn.addEventListener('click', closeDrawer);

        ai.askLive('').then((welcomeText) => {
            log.innerHTML = `
                <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:0.9rem;padding:0.75rem;color:#1e293b;line-height:1.45;">
                    ${formatBasicMarkdown(welcomeText)}
                </div>
            `;
        });

        // Real-time Supabase channel for live updates inside the AI drawer
        if (client && typeof client.channel === 'function') {
            client.channel('atl-ai-realtime')
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notices' }, (payload) => {
                    if (ticker && payload.new) ticker.textContent = `New Notice: ${payload.new.title}`;
                })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'atl_events' }, (payload) => {
                    if (ticker && payload.new) ticker.textContent = `New ${payload.new.event_type}: ${payload.new.title}`;
                })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' }, (payload) => {
                    if (ticker && payload.new) ticker.textContent = `New Photo Uploaded: ${payload.new.title}`;
                })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ideas_suggestions' }, (payload) => {
                    if (ticker && payload.new) ticker.textContent = `New Submission: ${payload.new.title}`;
                })
                .subscribe();
        }

        const sendQuestion = async (questionText) => {
            const trimmed = String(questionText || '').trim();
            if (!trimmed) return;
            if (contextRef.roleName) ai.setRole(contextRef.roleName);

            log.innerHTML += `
                <div style="align-self:flex-end;max-width:85%;background:#0f766e;color:#fff;border-radius:0.9rem;padding:0.6rem 0.8rem;line-height:1.4;">
                    ${escapeHtml(trimmed)}
                </div>
            `;
            log.scrollTop = log.scrollHeight;

            const answer = await ai.askLive(trimmed);
            log.innerHTML += `
                <div style="align-self:flex-start;max-width:92%;background:#ffffff;border:1px solid #e2e8f0;color:#1e293b;border-radius:0.9rem;padding:0.7rem 0.85rem;line-height:1.45;">
                    ${formatBasicMarkdown(answer)}
                </div>
            `;
            log.scrollTop = log.scrollHeight;
        };

        root.querySelectorAll('.atl-ai-chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                openDrawer();
                sendQuestion(chip.getAttribute('data-q'));
            });
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const qText = input.value;
            input.value = '';
            sendQuestion(qText);
        });
    }

    window.ATLRoleDashboard = {
        getThemeForType,
        getRoleCapabilities,
        ATLHelpingAI,
        mountSidePanelAI,

        async mount(containerId, options = {}) {
            const host = document.getElementById(containerId);
            if (!host) return;

            const sb = getClient(options.supabaseClient);
            const live = await fetchLiveSnapshot(sb);

            let memberTypes = live.memberTypes.length ? live.memberTypes : [
                { type_name: 'ATL Chairman' },
                { type_name: 'ATL Treasury' },
                { type_name: 'Group Leader' },
                { type_name: 'Student Member' }
            ];

            const params = new URLSearchParams(window.location.search);
            let activeType = options.memberType || params.get('role') || memberTypes[0].type_name;
            if (!memberTypes.some(t => t.type_name === activeType)) {
                memberTypes = [{ type_name: activeType }, ...memberTypes];
            }

            const sideCtx = { roleName: activeType, supabaseClient: sb };
            mountSidePanelAI(sideCtx);

            function render() {
                sideCtx.roleName = activeType;
                const theme = getThemeForType(activeType);
                const caps = getRoleCapabilities(activeType);
                const matchingMembers = live.members.filter(m =>
                    (m.member_type || (m.is_group_leader ? 'Group Leader' : 'Student Member')) === activeType
                );

                host.innerHTML = `
                    <div style="border:1px solid ${theme.border};background:${theme.soft};border-radius:1.25rem;overflow:hidden;">
                        <div style="background:${theme.hero};color:#fff;padding:1.5rem;">
                            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;">
                                <div>
                                    <span style="display:inline-block;background:${theme.badgeBg};color:${theme.badgeText};font-size:11px;font-weight:800;padding:0.25rem 0.75rem;border-radius:999px;text-transform:uppercase;">
                                        ${theme.name} • Unique Role Interface
                                    </span>
                                    <h3 style="font-size:1.5rem;font-weight:800;margin-top:0.5rem;">${escapeHtml(activeType)} Dashboard</h3>
                                    <p style="font-size:0.85rem;opacity:0.9;margin-top:0.25rem;">${escapeHtml(caps.tagline)}</p>
                                </div>
                                <div style="min-width:220px;">
                                    <label style="display:block;font-size:11px;font-weight:700;opacity:0.85;margin-bottom:0.35rem;">Switch Member Type Dashboard</label>
                                    <select id="rd-type-switcher" style="width:100%;padding:0.5rem 0.75rem;border-radius:0.75rem;color:#0f172a;font-size:0.85rem;font-weight:700;">
                                        ${memberTypes.map(t => `<option value="${escapeHtml(t.type_name)}" ${t.type_name === activeType ? 'selected' : ''}>${escapeHtml(t.type_name)}</option>`).join('')}
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div style="padding:1.5rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1.25rem;">
                            <div style="background:#fff;border:1px solid ${theme.border};border-radius:1rem;padding:1.25rem;">
                                <h4 style="font-weight:800;color:#0f172a;font-size:1rem;margin-bottom:0.75rem;">${escapeHtml(activeType)} Roster (${matchingMembers.length})</h4>
                                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;margin-bottom:1rem;text-align:center;">
                                    <div style="background:${theme.soft};padding:0.6rem;border-radius:0.75rem;">
                                        <div style="font-weight:800;color:${theme.accent};font-size:1.1rem;">${matchingMembers.length}</div>
                                        <div style="font-size:11px;color:#64748b;">In Role</div>
                                    </div>
                                    <div style="background:${theme.soft};padding:0.6rem;border-radius:0.75rem;">
                                        <div style="font-weight:800;color:${theme.accent};font-size:1.1rem;">${live.events.length}</div>
                                        <div style="font-size:11px;color:#64748b;">Events</div>
                                    </div>
                                    <div style="background:${theme.soft};padding:0.6rem;border-radius:0.75rem;">
                                        <div style="font-weight:800;color:${theme.accent};font-size:1.1rem;">${live.ideas.length}</div>
                                        <div style="font-size:11px;color:#64748b;">Ideas</div>
                                    </div>
                                </div>
                                <div style="max-height:190px;overflow-y:auto;font-size:0.8rem;">
                                    ${matchingMembers.length
                                        ? matchingMembers.map(m => `<div style="padding:0.45rem 0;border-bottom:1px solid #f1f5f9;"><strong>${escapeHtml(m.full_name)}</strong> <span style="color:#64748b;">(${escapeHtml(m.squad || 'ATL')})</span></div>`).join('')
                                        : `<p style="color:#94a3b8;">No members assigned to ${escapeHtml(activeType)} yet.</p>`}
                                </div>
                            </div>

                            <div style="background:#fff;border:1px solid ${theme.border};border-radius:1rem;padding:1.25rem;">
                                <h4 style="font-weight:800;color:#0f172a;font-size:1rem;margin-bottom:0.5rem;">Role Focus Modules</h4>
                                <p style="font-size:0.8rem;color:#64748b;margin-bottom:0.75rem;">The real-time <strong>ATL Helping AI</strong> panel stays open on the right until you click ✕.</p>
                                <ul style="margin:0;padding-left:1.1rem;font-size:0.82rem;color:#334155;line-height:1.7;">
                                    ${caps.widgets.map(w => `<li>${escapeHtml(w)}</li>`).join('')}
                                </ul>
                            </div>
                        </div>
                    </div>
                `;

                const switcher = document.getElementById('rd-type-switcher');
                if (switcher) {
                    switcher.addEventListener('change', (e) => {
                        activeType = e.target.value;
                        render();
                    });
                }
            }

            render();
        }
    };

    function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, (c) => ({
            '&': '&',
            '<': '<',
            '>': '>',
            '"': '"',
            "'": '''
        }[c]));
    }

    // Automatically mount the side-panel AI on any page that loads this script
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => mountSidePanelAI());
    } else {
        mountSidePanelAI();
    }
})();
