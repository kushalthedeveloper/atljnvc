(function () {
    const CFG = {
        SUPABASE_URL: 'https://vzhsptgkkucbjoioyuhn.supabase.co',
        SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6aHNwdGdra3VjYmpvaW95dWhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2OTQ5NzYsImV4cCI6MjExMjI3MDk3Nn0.7lF3C4qPqEADDyx8WinmIcgspt4AikT4osVjPjaKh60',
        FUNCTION_NAME: 'atl-helping-ai'
    };

    const sb = window.supabase ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
    const chatHistory = [];

    function aiEsc(s) {
        const map = {
            '\u0026': '\u0026amp;',
            '\u003C': '\u0026lt;',
            '\u003E': '\u0026gt;',
            '\u0022': '\u0026quot;',
            '\u0027': '\u0026#39;'
        };
        return String(s ?? '').replace(/[\u0026\u003C\u003E\u0022\u0027]/g, c => map[c]);
    }

    function fmt(text) {
        return aiEsc(text)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/\n/g, '<br>');
    }

    async function getLiveContext() {
        if (!sb) return {};
        const [n, ev, ph, vid, mem, hub, fol, inst] = await Promise.all([
            sb.from('notices').select('title,tag,description').order('created_at', { ascending: false }).limit(5),
            sb.from('atl_events').select('event_type,title,event_date,venue_or_mode').order('created_at', { ascending: false }).limit(5),
            sb.from('photos').select('title,category').order('created_at', { ascending: false }).limit(6),
            sb.from('videos').select('title,team').order('created_at', { ascending: false }).limit(5),
            sb.from('members').select('full_name,member_type,squad,project_title').limit(15),
            sb.from('ideas_suggestions').select('kind,title,category,contributor_name').order('created_at', { ascending: false }).limit(6),
            sb.from('atl_followers').select('id'),
            sb.from('instructor').select('id,name,designation,specialization').in('id', [1, 2])
        ]);

        const hubRows = hub.data || [];
        return {
            counts: {
                notices: (n.data || []).length,
                events: (ev.data || []).length,
                photos: (ph.data || []).length,
                videos: (vid.data || []).length,
                members: (mem.data || []).length,
                ideas: hubRows.filter(x => x.kind === 'idea').length,
                followers: (fol.data || []).length
            },
            recentNotices: n.data || [],
            recentEvents: ev.data || [],
            recentPhotos: ph.data || [],
            recentVideos: vid.data || [],
            members: mem.data || [],
            leadership: inst.data || []
        };
    }

    async function answerQuestion(prompt) {
        const clean = String(prompt || '').trim();
        const liveContext = await getLiveContext();

        if (!clean) {
            const c = liveContext.counts || {};
            return `**ATL Helping AI is live** with real-time portal data (**${c.events || 0}** events, **${c.photos || 0}** photos, **${c.videos || 0}** videos, **${c.ideas || 0}** ideas, **${c.members || 0}** members, **${c.followers || 0}** followers). Ask any question!`;
        }

        if (sb && typeof sb.functions?.invoke === 'function') {
            const { data, error } = await sb.functions.invoke(CFG.FUNCTION_NAME, {
                body: {
                    prompt: clean,
                    liveContext,
                    history: chatHistory
                }
            });

            if (!error && data?.reply) {
                chatHistory.push({ role: 'user', text: clean });
                chatHistory.push({ role: 'model', text: data.reply });
                return data.reply;
            }
        }

        const c = liveContext.counts || {};
        return `Live AI function is not connected yet. Currently in Supabase: **${c.events || 0}** events, **${c.photos || 0}** photos, **${c.videos || 0}** videos, **${c.ideas || 0}** ideas, **${c.members || 0}** members, and **${c.followers || 0}** followers. Deploy the **${CFG.FUNCTION_NAME}** Supabase Edge Function with **GEMINI_API_KEY** to enable full AI answers for any question.`;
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
                        <div style="font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#5eead4;">Generative Live AI</div>
                        <div style="font-weight:800;font-size:0.95rem;">ATL Helping AI</div>
                    </div>
                    <button id="ai-close-btn" type="button" title="Close AI Panel" style="background:rgba(255,255,255,0.16);color:#fff;border:none;border-radius:0.5rem;padding:0.3rem 0.65rem;font-weight:800;cursor:pointer;">✕</button>
                </div>
                <div id="ai-live-bar" style="padding:0.45rem 1rem;background:#ecfdf5;border-bottom:1px solid #a7f3d0;font-size:11px;font-weight:700;color:#065f46;">Real-time Supabase stream connected</div>
                <div id="ai-msgs" style="flex:1;overflow-y:auto;padding:0.9rem;display:flex;flex-direction:column;gap:0.65rem;font-size:0.8rem;background:#f8fafc;"></div>
                <form id="ai-form" style="padding:0.75rem;background:#fff;border-top:1px solid #e2e8f0;display:flex;gap:0.45rem;">
                    <input id="ai-input" type="text" required placeholder="Ask any question..." style="flex:1;padding:0.55rem 0.7rem;border:1px solid #cbd5e1;border-radius:0.7rem;font-size:0.8rem;">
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
            msgs.innerHTML += `<div style="align-self:flex-end;max-width:85%;background:#0f766e;color:#fff;border-radius:0.85rem;padding:0.55rem 0.75rem;">${aiEsc(clean)}</div>`;
            const thinkingId = `ai-think-${Date.now()}`;
            msgs.innerHTML += `<div id="${thinkingId}" style="align-self:flex-start;background:#fff;border:1px solid #e2e8f0;color:#64748b;border-radius:0.85rem;padding:0.55rem 0.75rem;">Thinking...</div>`;
            msgs.scrollTop = msgs.scrollHeight;

            const reply = await answerQuestion(clean);
            document.getElementById(thinkingId)?.remove();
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

        form.addEventListener('submit', e => {
            e.preventDefault();
            const v = input.value;
            input.value = '';
            ask(v);
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAI);
    else mountAI();
})();
