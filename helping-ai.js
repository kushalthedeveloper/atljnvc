(function () {
    const CFG = {
        SUPABASE_URL: 'https://vzhsptgkkucbjoioyuhn.supabase.co',
        SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6aHNwdGdra3VjYmpvaW95dWhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2OTQ5NzYsImV4cCI6MjExMjI3MDk3Nn0.7lF3C4qPqEADDyx8WinmIcgspt4AikT4osVjPjaKh60',
        FUNCTION_NAME: 'atl-helping-ai',
        CREATOR: 'G Kushal Kumar',
        DEV_UNLOCK_B64: 'a3VzaGkyNDExMjAxMA==' // Base64 for "kushi24112010"
    };

    const chatHistory = [];
    let devMode = false;
    let attachedFileData = null;

    function getSb() {
        if (window.atlSb) return window.atlSb;
        if (!window._aiFallbackSb && window.supabase) {
            window._aiFallbackSb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
        }
        return window._aiFallbackSb || null;
    }

    function getUserKey() {
        if (window.atlUser?.id) return `auth_${window.atlUser.id}`;
        let anonId = localStorage.getItem('atl_ai_anon_key');
        if (!anonId) {
            anonId = 'anon_' + Math.random().toString(36).slice(2, 12);
            localStorage.setItem('atl_ai_anon_key', anonId);
        }
        return anonId;
    }

    function decodeB64(b64) {
        try {
            return atob(b64);
        } catch (_e) {
            return '';
        }
    }

    function normalizeQuestion(q) {
        return String(q || '')
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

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
            .replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;padding:1px 5px;border-radius:4px;font-family:monospace;">$1</code>')
            .replace(/\n/g, '<br>');
    }

    function loadLocalMemories(userKey) {
        try {
            return JSON.parse(localStorage.getItem(`atl_mem_${userKey}`) || '[]');
        } catch (_e) {
            return [];
        }
    }

    function saveLocalMemories(userKey, list) {
        try {
            localStorage.setItem(`atl_mem_${userKey}`, JSON.stringify(list.slice(-40)));
        } catch (_e) {}
    }

    async function getLongTermMemories() {
        const key = getUserKey();
        const localMems = loadLocalMemories(key);
        const sb = getSb();
        if (!sb) return localMems;
        try {
            const { data } = await sb.from('ai_memories').select('memories').eq('user_key', key).maybeSingle();
            if (Array.isArray(data?.memories) && data.memories.length) {
                saveLocalMemories(key, data.memories);
                return data.memories;
            }
        } catch (_e) {}
        return localMems;
    }

    async function addLongTermMemory(fact) {
        const cleanFact = String(fact || '').trim();
        if (!cleanFact) return [];
        const key = getUserKey();
        const current = await getLongTermMemories();
        if (!current.includes(cleanFact)) current.push(cleanFact);
        saveLocalMemories(key, current);
        const sb = getSb();
        if (sb) {
            try {
                await sb.from('ai_memories').upsert({
                    user_key: key,
                    display_name: window.atlProfile?.full_name || window.atlUser?.email || 'Visitor',
                    memories: current.slice(-40),
                    updated_at: new Date().toISOString()
                }, { onConflict: 'user_key' });
            } catch (_e) {}
        }
        return current;
    }

    function extractAutoMemory(prompt) {
        const match = prompt.match(/(?:my name is|remember that|call me|my squad is)\s+(.+)/i);
        return match && match[1] ? match[1].slice(0, 140).trim() : null;
    }

    function getBrainCacheMap() {
        try {
            return JSON.parse(localStorage.getItem('atl_qa_brain_v1') || '{}');
        } catch (_e) {
            return {};
        }
    }

    function setBrainCacheMap(map) {
        try {
            const keys = Object.keys(map);
            if (keys.length > 200) {
                keys.slice(0, keys.length - 200).forEach(k => delete map[k]);
            }
            localStorage.setItem('atl_qa_brain_v1', JSON.stringify(map));
        } catch (_e) {}
    }

    function isTimeSensitiveQuestion(norm) {
        return /\b(latest|today|now|current|live|recent|notice|notices|event|events|follower|followers|member|members|time|date)\b/.test(norm);
    }

    async function lookupBrainAnswer(rawQuestion) {
        if (attachedFileData) return null;
        const norm = normalizeQuestion(rawQuestion);
        if (!norm || norm.length < 3 || isTimeSensitiveQuestion(norm)) return null;

        const localMap = getBrainCacheMap();
        if (localMap[norm]?.answer) {
            return { answer: localMap[norm].answer, source: 'Separate AI Brain (Instant Recall)' };
        }

        const sb = getSb();
        if (sb) {
            try {
                const { data } = await sb
                    .from('ai_qa_brain')
                    .select('id,answer,hits')
                    .eq('normalized_question', norm)
                    .maybeSingle();
                if (data?.answer) {
                    localMap[norm] = { answer: data.answer, cachedAt: Date.now() };
                    setBrainCacheMap(localMap);
                    sb.from('ai_qa_brain').update({ hits: (data.hits || 1) + 1 }).eq('id', data.id).then(() => {});
                    return { answer: data.answer, source: 'Separate AI Brain (Database)' };
                }
            } catch (_e) {}
        }
        return null;
    }

    async function storeInBrain(rawQuestion, answer) {
        const norm = normalizeQuestion(rawQuestion);
        if (!norm || norm.length < 3 || !answer || isTimeSensitiveQuestion(norm)) return;
        const localMap = getBrainCacheMap();
        localMap[norm] = { answer, cachedAt: Date.now() };
        setBrainCacheMap(localMap);

        const sb = getSb();
        if (sb) {
            try {
                await sb.from('ai_qa_brain').upsert({
                    normalized_question: norm,
                    original_question: String(rawQuestion).trim().slice(0, 300),
                    answer: String(answer).slice(0, 8000),
                    hits: 1,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'normalized_question' });
            } catch (_e) {}
        }
    }

    async function getLiveContext() {
        const sb = getSb();
        const fallback = {
            creator: CFG.CREATOR,
            currentTimeIST: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
        };
        if (!sb) return fallback;

        try {
            const [n, ev, ph, vid, mem, hub, fol, inst] = await Promise.all([
                sb.from('notices').select('title,tag,description').order('created_at', { ascending: false }).limit(5),
                sb.from('atl_events').select('event_type,title,event_date,venue_or_mode').order('created_at', { ascending: false }).limit(5),
                sb.from('photos').select('title,category').order('created_at', { ascending: false }).limit(6),
                sb.from('videos').select('title,team').order('created_at', { ascending: false }).limit(5),
                sb.from('members').select('full_name,squad,project_title').limit(15),
                sb.from('ideas_suggestions').select('kind,title,category,contributor_name').order('created_at', { ascending: false }).limit(6),
                sb.from('atl_followers').select('id'),
                sb.from('instructor').select('id,name,designation,specialization').in('id', [1, 2])
            ]);

            const hubRows = hub.data || [];
            return {
                ...fallback,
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
        } catch (_e) {
            return fallback;
        }
    }

    async function handleFileSelection(file) {
        if (!file) {
            attachedFileData = null;
            return '';
        }
        if (file.size > 2 * 1024 * 1024) {
            attachedFileData = null;
            return 'File exceeds 2 MB. Please attach a smaller file or image.';
        }

        const isImage = file.type.startsWith('image/');
        const lowerName = file.name.toLowerCase();

        if (/\.(exe|apk|zip|rar|7z|mp4|mp3|avi|mov)$/i.test(lowerName)) {
            attachedFileData = null;
            return `Unsupported media/executable file (${file.name}). Please attach an image, code file, or text file.`;
        }

        if (!isImage && /\.(docx|pdf|pptx|xlsx)$/i.test(lowerName)) {
            attachedFileData = null;
            return `For ${file.name}, please copy and paste the text into the chat or upload a screenshot image so ATL Helping AI can read it accurately.`;
        }

        try {
            attachedFileData = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    const res = String(reader.result || '');
                    if (isImage) {
                        const base64 = res.includes(',') ? res.split(',')[1] : '';
                        resolve({
                            name: file.name,
                            type: file.type || 'image/png',
                            isImage: true,
                            base64,
                            textPreview: ''
                        });
                    } else {
                        resolve({
                            name: file.name,
                            type: file.type || 'text/plain',
                            isImage: false,
                            base64: '',
                            textPreview: res.slice(0, 3500)
                        });
                    }
                };
                reader.onerror = () => reject(new Error('Could not read file'));
                if (isImage) reader.readAsDataURL(file);
                else reader.readAsText(file);
            });
            return '';
        } catch (_e) {
            attachedFileData = null;
            return 'Failed to read the selected file.';
        }
    }

    async function answerQuestion(prompt) {
        const clean = String(prompt || '').trim();
        const secretCode = decodeB64(CFG.DEV_UNLOCK_B64);

        if (clean === secretCode || clean === `/dev ${secretCode}`) {
            devMode = !devMode;
            return devMode
                ? `**DEVELOPER MODE ACTIVATED**\n• **Creator:** ${CFG.CREATOR}\n• **User Memory Key:** \`${getUserKey()}\`\n• **Brain Cache Count:** ${Object.keys(getBrainCacheMap()).length}`
                : `**Developer Mode Deactivated.**`;
        }

        if (/^remember\s*:/i.test(clean)) {
            const fact = clean.replace(/^remember\s*:/i, '').trim();
            const mems = await addLongTermMemory(fact);
            return `Saved to your long-term memory (${mems.length} items): **${fact}**`;
        }

        const autoFact = extractAutoMemory(clean);
        if (autoFact) await addLongTermMemory(autoFact);

        const memories = await getLongTermMemories();
        const liveContext = await getLiveContext();

        if (!clean && !attachedFileData) {
            const c = liveContext.counts || {};
            return `**ATL Helping AI is live** (By **${CFG.CREATOR}**) with **${memories.length}** saved memories and live portal stats (**${c.events || 0}** events, **${c.photos || 0}** photos, **${c.videos || 0}** videos, **${c.ideas || 0}** ideas, **${c.members || 0}** members, **${c.followers || 0}** followers). Ask any question!`;
        }

        const brainHit = await lookupBrainAnswer(clean);
        if (brainHit) {
            const debugTag = devMode ? `\n\n*[DEV MODE • ${brainHit.source} • Creator: ${CFG.CREATOR}]*` : '';
            return `${brainHit.answer}${debugTag}`;
        }

        const wantImage = /^(generate image|create image|draw|make an image of)\s*:?\s*(.+)/i.exec(clean);
        const wantVideo = /^(generate video|create video|make a short video of|make a video of)\s*:?\s*(.+)/i.exec(clean);
        const mediaRequest = wantImage
            ? { mode: 'image', subject: wantImage[2].trim() }
            : wantVideo
                ? { mode: 'video', subject: wantVideo[2].trim() }
                : null;

        const currentAttachment = attachedFileData;
        attachedFileData = null;
        const badgeEl = document.getElementById('ai-file-badge');
        if (badgeEl) badgeEl.textContent = '';

        const sb = getSb();
        if (sb && typeof sb.functions?.invoke === 'function') {
            try {
                const invokePromise = sb.functions.invoke(CFG.FUNCTION_NAME, {
                    body: {
                        prompt: clean || (currentAttachment ? `Analyze attached file: ${currentAttachment.name}` : 'Hello'),
                        liveContext,
                        memories,
                        history: chatHistory.slice(-6),
                        devMode,
                        mediaRequest,
                        attachment: currentAttachment
                            ? {
                                name: currentAttachment.name,
                                mimeType: currentAttachment.type,
                                isImage: currentAttachment.isImage,
                                base64: currentAttachment.base64,
                                textContent: currentAttachment.textPreview
                            }
                            : null
                    }
                });

                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Request timed out after 15 seconds.')), 15000)
                );

                const { data, error } = await Promise.race([invokePromise, timeoutPromise]);

                if (!error && data?.reply) {
                    chatHistory.push({ role: 'user', text: clean || `[File: ${currentAttachment?.name}]` });
                    chatHistory.push({ role: 'model', text: data.reply });

                    if (!currentAttachment && !mediaRequest) {
                        await storeInBrain(clean, data.reply);
                    }

                    const debugTag = devMode
                        ? `\n\n*[DEV MODE • Model: ${data.modelUsed || 'auto'} • Memories: ${memories.length} • Creator: ${CFG.CREATOR}]*`
                        : '';
                    return `${data.reply}${debugTag}`;
                }

                return `Could not complete AI request: ${error?.message || data?.error || 'No response from Edge Function.'}`;
            } catch (err) {
                return `AI request stopped: ${err?.message || String(err)}`;
            }
        }

        const c = liveContext.counts || {};
        return `Live AI fallback summary (Creator: **${CFG.CREATOR}**): **${c.events || 0}** events, **${c.photos || 0}** photos, **${c.videos || 0}** videos, **${c.ideas || 0}** ideas, **${c.members || 0}** members, and **${c.followers || 0}** followers.`;
    }

    function mountAI() {
        if (document.getElementById('atl-side-ai')) return;
        const sb = getSb();
        const wrap = document.createElement('div');
        wrap.id = 'atl-side-ai';
        wrap.innerHTML = `
            <button id="ai-open-btn" type="button" style="position:fixed;right:18px;bottom:18px;z-index:60;background:#0f172a;color:#fff;border:1px solid #0f766e;border-radius:999px;padding:0.75rem 1.15rem;font-weight:800;font-size:0.8rem;cursor:pointer;box-shadow:0 10px 25px rgba(15,23,42,0.35);">
                ● ATL Helping AI
            </button>
            <aside id="ai-panel" style="position:fixed;top:64px;right:0;height:calc(100vh - 64px);width:min(380px,92vw);z-index:65;background:#ffffff;border-left:1px solid #cbd5e1;box-shadow:-12px 0 32px rgba(15,23,42,0.18);transform:translateX(0);transition:transform 0.2s ease;display:flex;flex-direction:column;">
                <div style="background:linear-gradient(135deg,#0f172a,#0f766e);color:#fff;padding:0.85rem 1.1rem;display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <div style="font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#5eead4;">Live AI • By ${aiEsc(CFG.CREATOR)}</div>
                        <div style="font-weight:800;font-size:0.95rem;">ATL Helping AI</div>
                    </div>
                    <button id="ai-close-btn" type="button" title="Close AI Panel" style="background:rgba(255,255,255,0.16);color:#fff;border:none;border-radius:0.5rem;padding:0.3rem 0.65rem;font-weight:800;cursor:pointer;">✕</button>
                </div>
                <div id="ai-live-bar" style="padding:0.42rem 1rem;background:#ecfdf5;border-bottom:1px solid #a7f3d0;font-size:11px;font-weight:700;color:#065f46;">Long-term memory & Q&A brain active</div>
                <div id="ai-msgs" style="flex:1;overflow-y:auto;padding:0.9rem;display:flex;flex-direction:column;gap:0.65rem;font-size:0.8rem;background:#f8fafc;"></div>
                <div id="ai-file-badge" style="padding:0 0.75rem;font-size:11px;font-weight:700;color:#0f766e;"></div>
                <form id="ai-form" style="padding:0.65rem 0.75rem;background:#fff;border-top:1px solid #e2e8f0;display:flex;gap:0.4rem;align-items:center;">
                    <label title="Attach Image or File" style="cursor:pointer;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:0.65rem;padding:0.5rem 0.6rem;font-size:0.78rem;font-weight:800;color:#0f172a;">
                        +File
                        <input id="ai-file-input" type="file" style="display:none;">
                    </label>
                    <input id="ai-input" type="text" placeholder="Ask anything, attach file, or enter code..." style="flex:1;padding:0.55rem 0.7rem;border:1px solid #cbd5e1;border-radius:0.7rem;font-size:0.8rem;">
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
        const fileInput = document.getElementById('ai-file-input');
        const fileBadge = document.getElementById('ai-file-badge');
        const msgs = document.getElementById('ai-msgs');
        const liveBar = document.getElementById('ai-live-bar');

        openBtn.addEventListener('click', () => { panel.style.transform = 'translateX(0)'; input.focus(); });
        closeBtn.addEventListener('click', () => { panel.style.transform = 'translateX(100%)'; });

        fileInput.addEventListener('change', async () => {
            const f = fileInput.files?.[0];
            if (!f) return;
            const errMsg = await handleFileSelection(f);
            if (errMsg) {
                fileInput.value = '';
                fileBadge.textContent = errMsg;
            } else {
                fileBadge.textContent = `Attached: ${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`;
            }
        });

        const ask = async (qText) => {
            const clean = String(qText || '').trim();
            if (!clean && !attachedFileData) return;

            const hadAttachment = !!attachedFileData;
            const attachmentName = attachedFileData?.name || '';
            const userBubble = clean
                ? (hadAttachment ? `${aiEsc(clean)}<br><small>File: ${aiEsc(attachmentName)}</small>` : aiEsc(clean))
                : `Uploaded file: <strong>${aiEsc(attachmentName)}</strong>`;

            msgs.innerHTML += `<div style="align-self:flex-end;max-width:85%;background:#0f766e;color:#fff;border-radius:0.85rem;padding:0.55rem 0.75rem;">${userBubble}</div>`;
            const thinkingId = `ai-think-${Date.now()}`;
            msgs.innerHTML += `<div id="${thinkingId}" style="align-self:flex-start;background:#fff;border:1px solid #e2e8f0;color:#64748b;border-radius:0.85rem;padding:0.55rem 0.75rem;">Thinking...</div>`;
            msgs.scrollTop = msgs.scrollHeight;

            try {
                const reply = await answerQuestion(clean);
                fileInput.value = '';
                document.getElementById(thinkingId)?.remove();
                msgs.innerHTML += `<div style="align-self:flex-start;max-width:92%;background:#fff;border:1px solid #e2e8f0;color:#1e293b;border-radius:0.85rem;padding:0.65rem 0.8rem;line-height:1.45;">${fmt(reply)}</div>`;
            } catch (err) {
                fileInput.value = '';
                document.getElementById(thinkingId)?.remove();
                msgs.innerHTML += `<div style="align-self:flex-start;max-width:92%;background:#fff;border:1px solid #fecaca;color:#991b1b;border-radius:0.85rem;padding:0.65rem 0.8rem;line-height:1.45;">Error: ${aiEsc(err?.message || String(err))}</div>`;
            }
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
