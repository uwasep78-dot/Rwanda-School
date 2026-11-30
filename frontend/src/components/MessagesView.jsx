import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Send,
  Paperclip,
  MessageSquare,
  X,
  Download,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';
import { messagingAPI, fileUrl, withToken, apiError } from '../api';
import { useAuth } from '../context/AuthContext';
import { formatSize, validateFile, isImage } from '../utils/files';
import DocumentViewer from './DocumentViewer';

export default function MessagesView() {
  const { user } = useAuth();
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState('');
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [contactQuery, setContactQuery] = useState('');
  const [contactResults, setContactResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [pending, setPending] = useState([]);
  const [shared, setShared] = useState([]);
  const [viewer, setViewer] = useState(null);
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const fileRef = useRef(null);
  const bodyRef = useRef(null);

  const loadConversations = async (selectId = null) => {
    try {
      const { data } = await messagingAPI.conversations();
      setConversations(data || []);
      const target = selectId || activeId || (data && data.length > 0 ? data[0]._id || data[0].id : null);
      if (target) setActiveId(target);
      return data || [];
    } catch {
      setConversations([]);
      return [];
    }
  };

  useEffect(() => {
    (async () => {
      await loadConversations();
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      setActive(null);
      setShared([]);
      setPending([]);
      return;
    }
    (async () => {
      try {
        const [mRes, aRes] = await Promise.all([
          messagingAPI.messages(activeId),
          messagingAPI.attachments(activeId).catch(() => ({ data: [] })),
        ]);
        setMessages(mRes.data || []);
        setShared(aRes.data || []);
        const conv = conversations.find((c) => (c._id || c.id) === activeId);
        setActive(conv || null);
      } catch {
        setMessages([]);
      }
    })();
  }, [activeId, conversations]);

  useEffect(() => {
    const q = contactQuery.trim();
    if (q.length < 2) {
      setContactResults([]);
      return undefined;
    }
    let alive = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await messagingAPI.searchContacts(q);
        if (alive) setContactResults(data || []);
      } catch {
        if (alive) setContactResults([]);
      } finally {
        if (alive) setSearching(false);
      }
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [contactQuery]);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [messages]);

  const openWithUser = async (participantId) => {
    setSendError('');
    try {
      const { data } = await messagingAPI.createConversation(participantId);
      const id = data._id || data.id;
      const convs = await loadConversations(id);
      setActiveId(id);
      setActive(convs.find((c) => (c._id || c.id) === id) || { ...data });
      setContactQuery('');
      setContactResults([]);
    } catch (err) {
      setSendError(apiError(err, 'Could not start conversation'));
    }
  };

  const send = async () => {
    const text = draft.trim();
    const files = pending;
    if ((!text && files.length === 0) || !activeId) return;
    setSending(true);
    setSendError('');
    try {
      const { data } = await messagingAPI.send(activeId, text, files);
      setMessages((prev) => [...prev, data]);
      setDraft('');
      setPending([]);
      loadConversations(activeId);
      const aRes = await messagingAPI.attachments(activeId).catch(() => ({ data: [] }));
      setShared(aRes.data || []);
    } catch (err) {
      setSendError(apiError(err, 'Send failed'));
    } finally {
      setSending(false);
    }
  };

  const addFiles = (event) => {
    const picked = Array.from(event.target.files || []);
    const valid = [];
    for (const file of picked) {
      const problem = validateFile(file, 'chat');
      if (problem) {
        setSendError(problem);
        continue;
      }
      valid.push(file);
    }
    if (valid.length) setSendError('');
    setPending((prev) => [...prev, ...valid]);
    event.target.value = '';
  };

  const filteredConvs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      [c.other?.fullName, c.other?.email, c.other?.companyName, c.lastMessage].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }, [conversations, search]);

  if (loading) return <div className="panel" style={{ padding: 40, textAlign: 'center' }}>Loading messages...</div>;

  return (
    <div className="msg-layout">
      <aside className="convo-list">
        <div className="convo-search">
          <input placeholder="Search conversations..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div style={{ padding: '8px 10px', borderBottom: '1px solid #e2e8f0' }}>
          <label style={{ display: 'block', fontSize: 12, color: '#334155', marginBottom: 6, fontWeight: 600 }}>
            <Search size={13} /> Find a company or person
          </label>
          <input
            placeholder="Type a name or company..."
            value={contactQuery}
            onChange={(e) => setContactQuery(e.target.value)}
            style={{ width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13 }}
          />
          {searching && <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>Searching...</div>}
          {contactQuery.trim().length >= 2 && !searching && (
            <div style={{ marginTop: 6, display: 'grid', gap: 6, maxHeight: 180, overflow: 'auto' }}>
              {contactResults.length ? (
                contactResults.map((u) => (
                  <button key={u.id} className="convo-item" style={{ textAlign: 'left', padding: '8px 10px' }} onClick={() => openWithUser(u.id)}>
                    <span className="avatar" style={{ width: 30, height: 30, fontSize: 12 }}>
                      {(u.companyName || u.fullName || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                    </span>
                    <span style={{ flex: 1 }}>
                      <h4 style={{ margin: 0, fontSize: 13 }}>{u.companyName || u.fullName}</h4>
                      <p style={{ margin: 0, fontSize: 11, color: '#64748b' }}>
                        {u.role === 'COMPANY_SUPERVISOR' ? 'Company' : 'User'}
                        {u.verificationStatus ? ` · ${u.verificationStatus}` : ''}
                      </p>
                    </span>
                    <MessageSquare size={14} />
                  </button>
                ))
              ) : (
                <div style={{ fontSize: 12, color: '#64748b' }}>No results found.</div>
              )}
            </div>
          )}
        </div>
        {filteredConvs.length === 0 && !contactQuery && (
          <div style={{ padding: 12, fontSize: 13, color: '#64748b' }}>No conversations yet. Search a company or person above to start.</div>
        )}
        {filteredConvs.map((c) => (
          <button key={c._id || c.id} className={`convo-item ${(c._id || c.id) === activeId ? 'active' : ''}`} onClick={() => setActiveId(c._id || c.id)}>
            <span className="avatar">
              {(c.other?.companyName || c.other?.fullName || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}
            </span>
            <span>
              <h4>{c.other?.companyName || c.other?.fullName || 'Conversation'}</h4>
              <p>{c.lastMessage || 'No messages yet'}</p>
            </span>
            <time>{c.lastMessageAt ? new Date(c.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--'}</time>
          </button>
        ))}
      </aside>

      <section className="chat-pane">
        <div className="chat-head">
          <span className="avatar">
            {(active?.other?.companyName || active?.other?.fullName || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}
          </span>
          <div>
            <h4>{active?.other?.companyName || active?.other?.fullName || 'Select a conversation'}</h4>
            <span>{active?.other ? (active.other.verificationStatus ? `Verification: ${active.other.verificationStatus}` : 'Contact') : 'No conversation selected'}</span>
          </div>
        </div>

        <div className="chat-body" ref={bodyRef}>
          {messages.length === 0 && <p style={{ color: '#64748b', fontSize: 13, textAlign: 'center', marginTop: 20 }}>No messages yet.</p>}
          {messages.map((m) => {
            const mine = String(m.senderId) === String(user?.id);
            return (
              <div key={m.id} className={`bubble ${mine ? 'me' : 'them'}`}>
                {m.content}
                {m.attachments && m.attachments.length > 0 && (
                  <div className="bubble-files">
                    {m.attachments.map((a) => (
                      <button key={a.fileId} className="bubble-file" onClick={() => setViewer({ ...a, name: a.name })}>
                        {isImage(a.mimeType) ? <ImageIcon size={15} /> : <FileText size={15} />}
                        <span>{a.name}</span>
                        <span className="muted-note">{formatSize(a.size)}</span>
                      </button>
                    ))}
                  </div>
                )}
                <time>{m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}</time>
              </div>
            );
          })}
        </div>

        {sendError && <div className="form-error" style={{ margin: '0 14px 8px' }}>{sendError}</div>}

        {pending.length > 0 && (
          <div className="pending-files">
            {pending.map((f, i) => (
              <span className="pending-file" key={`${f.name}-${i}`}>
                <Paperclip size={13} /> {f.name}
                <button className="icon-btn" style={{ width: 20, height: 20 }} onClick={() => setPending((prev) => prev.filter((_, idx) => idx !== i))}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="chat-input">
          <input ref={fileRef} type="file" multiple hidden onChange={addFiles} accept="application/pdf,image/png,image/jpeg,.doc,.docx" />
          <button className="icon-btn" disabled={!activeId} onClick={() => fileRef.current && fileRef.current.click()} title="Attach a file">
            <Paperclip size={18} />
          </button>
          <input
            placeholder="Type a message..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            disabled={!activeId}
          />
          <button className="send-btn" onClick={send} disabled={!activeId || sending}>
            <Send size={18} />
          </button>
        </div>

        {pending.length > 0 && (
          <div style={{ padding: '0 14px 8px' }}>
            <span className="muted-note">{pending.length} file(s) ready to send</span>
          </div>
        )}
      </section>

      {activeId && (
        <div className="chat-attachments">
          <h4>
            <Paperclip size={14} /> Shared files ({shared.length})
          </h4>
          {shared.length === 0 && <p className="muted-note">No shared files yet.</p>}
          {shared.map((a) => (
            <div className="shared-file" key={a.id}>
              <button className="grow" onClick={() => setViewer({ ...a, name: a.name })}>
                <b>{a.name}</b>
                <span className="muted-note">{formatSize(a.size)}</span>
              </button>
              <a className="icon-btn" href={withToken(a.downloadUrl || fileUrl(a.fileId))} target="_blank" rel="noreferrer" title="Download">
                <Download size={15} />
              </a>
            </div>
          ))}
        </div>
      )}

      <DocumentViewer doc={viewer} onClose={() => setViewer(null)} />
    </div>
  );
}