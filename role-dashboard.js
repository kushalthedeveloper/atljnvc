(function () {
    const ROLE_PALETTES = [
        { name: 'Teal Vanguard', accent: '#0f766e', soft: '#f0fdfa', border: '#99f6e4', badgeBg: '#ccfbf1', badgeText: '#115e59', hero: 'linear-gradient(135deg, #0f172a 0%, #115e59 60%, #0f766e 100%)' },
        { name: 'Amber Command', accent: '#b45309', soft: '#fffbeb', border: '#fde68a', badgeBg: '#fef3c7', badgeText: '#92400e', hero: 'linear-gradient(135deg, #1e1b4b 0%, #78350f 65%, #b45309 100%)' },
        { name: 'Indigo Lab', accent: '#4338ca', soft: '#eef2ff', border: '#c7d2fe', badgeBg: '#e0e7ff', badgeText: '#3730a3', hero: 'linear-gradient(135deg, #0f172a 0%, #312e81 60%, #4338ca 100%)' },
        { name: 'Emerald Hub', accent: '#047857', soft: '#ecfdf5', border: '#a7f3d0', badgeBg: '#d1fae5', badgeText: '#065f46', hero: 'linear-gradient(135deg, #064e3b 0%, #065f46 60%, #047857 100%)' },
        { name: 'Rose Studio', accent: '#be123c', soft: '#fff1f2', border: '#fecdd3', badgeBg: '#ffe4e6', badgeText: '#9f1239', hero: 'linear-gradient(135deg, #18181b 0%, #881337 65%, #be123c 100%)' },
        { name: 'Cyan Systems', accent: '#0e7490', soft: '#ecfeff', border: '#a5f3fc', badgeBg: '#cffafe', badgeText: '#155e75', hero: 'linear-gradient(135deg, #0f172a 0%, #164e63 60%, #0e7490 100%)' }
    ];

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
        const client = sb || (window.ATL_CONFIG && window.supabase
            ? window.supabase.createClient(window.ATL_CONFIG.SUPABASE_URL, window.ATL_CONFIG.SUPABASE_ANON_KEY)
            : null);

        if (!client) {
            return { events: [], photos: [], videos: [], members: [], ideas: [], notices: [], followers: [] };
        }

        const [evRes, phRes, vidRes, memRes, hubRes, notRes, folRes] = await Promise.all([
            client.from('atl_events').select('*').order('created_at', { ascending: false }),
            client.from('photos').select('*').order('created_at', { ascending: false }),
            client.from('videos').select('*').order('created_at', { ascending: false }),
            client.from('members').select('*').order('created_at', { ascending: true }),
            client.from('ideas_suggestions').select('*').order('created_at', { ascending: false }),
            client.from('notices').select('*').order('created_at', { ascending: false }),
            client.from('atl_followers').select('*').order('created_at', { ascending: false })
        ]);

        const hubRows = hubRes.data || [];
        return {
            events: evRes.data || [],
            photos: phRes.data || [],
            videos: vidRes.data || [],
            members: memRes.data || [],
            ideas: hubRows.filter(x => x.kind === 'idea'),
            notices: notRes.data || [],
            followers: folRes.data || []
        };
    }

    class ATLHelpingAI {
        constructor(roleName, sb) {
            this.roleName = roleName || 'ATL Explorer';
            this.sb = sb || null;
        }

        setRole(roleName) {
            this.roleName = roleName || 'ATL Explorer';
        }

        async askLive(prompt, fallbackData = {}) {
            const live = await fetchLiveSnapshot(this.sb);
            const data = {
                events: live.events.length ? live.events : (fallbackData.events || []),
                photos: live.photos.length ? live.photos : (fallbackData.photos || []),
                videos: live.videos.length ? live.videos : (fallbackData.videos || []),
                members: live.members.length ? live.members : (fallbackData.members || []),
                ideas: live.ideas.length ? live.ideas : (fallbackData.ideas || []),
                notices: live.notices.length ? live.notices : (fallbackData.notices || []),
                followers: live.followers.length ? live.followers : (fallbackData.followers || [])
            };

            const q = String(prompt || '').toLowerCase().trim();
            const evCount = data.events.length;
            const phCount = data.photos.length;
            const vidCount = data.videos.length;
            const memCount = data.members.length;
            const ideaCount = data.ideas.length;
            const folCount = data.followers.length;

            if (!q) {
                return `Live status for **${this.roleName}**: **${evCount}** events, **${phCount}** photos, **${vidCount}** videos, **${ideaCount}** ideas, **${memCount}** members, and **${folCount}** followers. Ask about why ATL exists, ATL activities, or how to use the website.`;
            }

            if (q.includes('why atl') || q.includes('purpose') || q.includes('objective') || q.includes('why is atl') || q.includes('what is atl')) {
                return `**Why ATL Exists:** Atal Tinkering Labs (ATL) give students a hands-on workspace to build curiosity, creativity, design mindset, computational thinking, and real-world problem-solving skills through DIY STEM experimentation rather than passive memorization alone.`;
            }

            if (q.includes('activit') || q.includes('robot') || q.includes('3d') || q.includes('iot') || q.includes('tinker') || q.includes('workshop')) {
                return `**ATL Activities (Live):** Students build line-follower and obstacle-avoiding robots, sensor and microcontroller circuits, smart IoT monitors, 3D designs/prints, and prototypes for hackathons and ideathons. Live counts right now: **${evCount}** events, **${phCount}** photos, and **${vidCount}** videos.`;
            }

            if (q.includes('hackathon') || q.includes('ideathon') || q.includes('event')) {
                const latestEv = data.events[0] ? ` Latest event: **${data.events[0].title}** (${data.events[0].event_date}).` : '';
                return `**Hackathons & Ideathons (Live):** There are currently **${evCount}** events in the database.${latestEv}`;
            }

            if (q.includes('idea') || q.includes('innovat') || q.includes('suggest')) {
                const latestIdea = data.ideas[0] ? ` Latest idea: **${data.ideas[0].title}** by ${data.ideas[0].contributor_name}.` : '';
                return `**Innovative Hub (Live):** There are **${ideaCount}** submitted ideas.${latestIdea} Anyone worldwide can submit an idea from the Innovative Hub section.`;
            }

            if (q.includes('follow') || q.includes('remind') || q.includes('notice')) {
                return `**Follow & Reminders (Live):** There are **${folCount}** followers subscribed and **${data.notices.length}** notices posted. Visitors can subscribe in the Follow section to receive reminders on events, activities, and photos.`;
            }

            if (q.includes('website') || q.includes('portal') || q.includes('how to') || q.includes('login') || q.includes('role') || q.includes('type')) {
                return `**atlinnovators Portal & Roles (${this.roleName}):** The portal includes Events, Photos, Videos, the global Innovative Hub, Suggestion Box, Follow & Reminders, and dynamic role dashboards (**${memCount}** members across roles).`;
            }

            return `**Live ATL Helping AI (${this.roleName}):** Right now there are **${evCount}** events, **${phCount}** photos, **${vidCount}** videos, **${ideaCount}** ideas, **${memCount}** members, and **${folCount}** followers. Ask me why ATL exists, what ATL activities happen, or how to use any section of the website.`;
        }
    }

    function formatBasicMarkdown(text) {
        return escapeHtml(text)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/`([^`]+)`/g, '<code style="background:#e2e8f0;padding:0.1rem 0.35rem;border-radius:0.35rem;font-size:0.75rem;">$1</code>');
    }

    function mountSidePanelAI(contextRef = {}) {
        if (document.getElementById('atl-side-ai-root')) return;

        const ai = new ATLHelpingAI(contextRef.roleName || 'ATL Explorer', contextRef.supabaseClient || null);
        const root = document.createElement('div');
        root.id = 'atl-side-ai-root';
        root.innerHTML = `
            <button id="atl-ai-fab" type="button" aria-label="Open ATL Helping AI"
                style="position:fixed;right:20px;bottom:76px;z-index:60;background:linear-gradient(135deg,#0f172a,#0f766e);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:999px;padding:0.75rem 1.1rem;font-weight:800;font-size:0.8rem;box-shadow:0 12px 24px -6px rgba(15,23,42,0.45);cursor:pointer;display:flex;align-items:center;gap:0.45rem;">
                <span>✨</span><span>ATL Helping AI</span>
            </button>

            <aside id="atl-ai-drawer"
                style="position:fixed;top:0;right:0;height:100vh;width:min(390px,94vw);z-index:70;background:#ffffff;border-left:1px solid #e2e8f0;box-shadow:-16px 0 40px -12px rgba(15,23,42,0.25);transform:translateX(0);transition:transform 0.25s ease;display:flex;flex-direction:column;">
                <div style="background:linear-gradient(135deg,#0f172a,#134e4a);color:#fff;padding:1rem 1.25rem;display:flex;align-items:center;justify-content:space-between;">
                    <div>
                        <div style="font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#5eead4;">Real-Time atlinnovators Assistant</div>
                        <h3 style="font-weight:800;font-size:1rem;margin-top:0.15rem;">ATL Helping AI</h3>
                    </div>
                    <button id="atl-ai-close" type="button" title="Close AI Panel" style="background:rgba(255,255,255,0.14);color:#fff;border:none;border-radius:0.5rem;padding:0.35rem 0.65rem;font-weight:700;cursor:pointer;">✕</button>
                </div>

                <div style="padding:0.65rem 1rem;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;flex-wrap:wrap;gap:0.35rem;">
                    <button type="button" class="atl-ai-chip" data-q="Why ATL?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;color:#0f172a;padding:0.25rem 0.6rem;border-radius:999px;cursor:pointer;">Why ATL?</button>
                    <button type="button" class="atl-ai-chip" data-q="What ATL activities happen?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;color:#0f172a;padding:0.25rem 0.6rem;border-radius:999px;cursor:pointer;">ATL Activities</button>
                    <button type="button" class="atl-ai-chip" data-q="How does this website work?" style="font-size:11px;font-weight:700;background:#fff;border:1px solid #cbd5e1;color:#0f172a;padding:0.25rem 0.6rem;border-radius:999px;cursor:pointer;">About Website</button>
                </div>

                <div id="atl-ai-messages" style="flex:1;overflow-y:auto;padding:1rem;display:flex;flex-direction:column;gap:0.75rem;font-size:0.82rem;background:#f8fafc;">
                    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:0.9rem;padding:0.75rem;color:#1e293b;line-height:1.45;">
                        Connecting to live ATL data...
                    </div>
                </div>

                <form id="atl-ai-form" style="padding:0.85rem;background:#ffffff;border-top:1px solid #e2e8f0;display:flex;gap:0.5rem;">
                    <input id="atl-ai-input" type="text" required placeholder="Ask about website, ATL activities, why ATL..."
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

        ai.askLive('', contextRef.getData ? contextRef.getData() : {}).then((welcomeText) => {
            log.innerHTML = `
                <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:0.9rem;padding:0.75rem;color:#1e293b;line-height:1.45;">
                    ${formatBasicMarkdown(welcomeText)}
                </div>
            `;
        });

        const sendQuestion = async (questionText) => {
            const trimmed = String(questionText || '').trim();
            if (!trimmed) return;
            if (contextRef.roleName) ai.setRole(contextRef.roleName);
            const fallback = contextRef.getData ? contextRef.getData() : {};

            log.innerHTML += `
                <div style="align-self:flex-end;max-width:85%;background:#0f766e;color:#fff;border-radius:0.9rem;padding:0.6rem 0.8rem;line-height:1.4;">
                    ${escapeHtml(trimmed)}
                </div>
            `;
            log.scrollTop = log.scrollHeight;

            const answer = await ai.askLive(trimmed, fallback);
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

            const cfg = options.config || window.ATL_CONFIG;
            const sb = options.supabaseClient || (cfg && window.supabase
                ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
                : null);

            let memberTypes = [
                { type_name: 'ATL Chairman' },
                { type_name: 'ATL Treasury' },
                { type_name: 'Group Leader' },
                { type_name: 'Student Member' }
            ];
            let members = [];
            let events = [];
            let photos = [];
            let ideas = [];

            if (sb) {
                const [mtRes, mRes, evRes, phRes, hubRes] = await Promise.all([
                    sb.from('member_types').select('*').order('created_at', { ascending: true }),
                    sb.from('members').select('*').order('created_at', { ascending: true }),
                    sb.from('atl_events').select('*').order('created_at', { ascending: false }),
                    sb.from('photos').select('*').order('created_at', { ascending: false }),
                    sb.from('ideas_suggestions').select('*').order('created_at', { ascending: false })
                ]);
                if (mtRes.data && mtRes.data.length) memberTypes = mtRes.data;
                members = mRes.data || [];
                events = evRes.data || [];
                photos = phRes.data || [];
                ideas = (hubRes.data || []).filter(x => x.kind === 'idea');
            }

            const params = new URLSearchParams(window.location.search);
            let activeType = options.memberType || params.get('role') || memberTypes[0].type_name;
            if (!memberTypes.some(t => t.type_name === activeType)) {
                memberTypes = [{ type_name: activeType }, ...memberTypes];
            }

            const sideCtx = {
                roleName: activeType,
                supabaseClient: sb,
                getData: () => ({ members, events, photos, ideas })
            };
            mountSidePanelAI(sideCtx);

            function render() {
                sideCtx.roleName = activeType;
                const theme = getThemeForType(activeType);
                const caps = getRoleCapabilities(activeType);
                const matchingMembers = members.filter(m =>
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
                                        <div style="font-weight:800;color:${theme.accent};font-size:1.1rem;">${events.length}</div>
                                        <div style="font-size:11px;color:#64748b;">Events</div>
                                    </div>
                                    <div style="background:${theme.soft};padding:0.6rem;border-radius:0.75rem;">
                                        <div style="font-weight:800;color:${theme.accent};font-size:1.1rem;">${ideas.length}</div>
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
                                <p style="font-size:0.8rem;color:#64748b;margin-bottom:0.75rem;">The <strong>ATL Helping AI</strong> side panel stays open until you click ✕, and you can reopen it anytime using the bottom-right button.</p>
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
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[c]));
    }
})();
