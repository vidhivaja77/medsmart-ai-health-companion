import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Bot, Check, ChevronRight, CircleHelp, Clock3, LoaderCircle, MessageCircle, Plus, Send, ShieldAlert, Trash2 } from 'lucide-react'
import { DashboardHeader, DashboardSidebar } from './Dashboard.jsx'
import { clearDemoSession, getDemoSessionUser } from '../utils/demoAuth.js'
import { AiAssistantApiError, deleteAiConversation, getAiConversation, listAiConversations, sendAiMessage } from '../services/aiAssistantService.js'
import AssistantMarkdown from '../components/AssistantMarkdown.jsx'
import { scrollChatToLatest } from '../utils/chatScroll.js'
import aiRobot from '../assets/illustrations/ai-robot.png'
import './AiAssistant.css'

const suggestedQuestions = [
  'How do I understand a prescription label?',
  'What is paracetamol used for?',
  'Side effects of amoxicillin',
  'General health tips',
]

function conversationIdOf(conversation) {
  return conversation?.id || conversation?._id || ''
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages)) return []
  return messages.filter((message) => ['user', 'assistant'].includes(message.role) && typeof message.content === 'string')
    .map((message, index) => ({ id: message.id || message._id || `${message.role}-${index}`, role: message.role, content: message.content, createdAt: message.createdAt }))
}

function errorKind(error) {
  return error instanceof AiAssistantApiError ? error.code : 'api_error'
}

function AiAssistant() {
  const navigate = useNavigate()
  const user = getDemoSessionUser()
  const displayName = user?.fullName || 'Account'
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account'
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'D'
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [conversations, setConversations] = useState([])
  const [conversationId, setConversationId] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [loadingConversation, setLoadingConversation] = useState(false)
  const [sending, setSending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [pageError, setPageError] = useState(null)
  const [chatError, setChatError] = useState(null)
  const [notice, setNotice] = useState('')
  const messageListRef = useRef(null)
  const textareaRef = useRef(null)
  const messageSequenceRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    listAiConversations({ signal: controller.signal })
      .then((items) => {
        setConversations(items)
        setPageError(null)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setPageError({ kind: errorKind(error), message: error.message })
      })
      .finally(() => { if (!controller.signal.aborted) setLoadingList(false) })
    return () => controller.abort()
  }, [])

  useLayoutEffect(() => {
    scrollChatToLatest(messageListRef.current)
  }, [messages, sending, loadingConversation])

  const visibleConversations = useMemo(() => {
    const query = search.trim().toLowerCase()
    return conversations.filter((conversation) => !query || String(conversation.title || 'New conversation').toLowerCase().includes(query))
  }, [conversations, search])

  function logout() {
    clearDemoSession()
    navigate('/', { replace: true })
  }

  function startNewChat() {
    setConversationId('')
    setMessages([])
    setChatError(null)
    setNotice('')
    setDraft('')
    textareaRef.current?.focus()
  }

  async function openConversation(id) {
    if (!id || sending) return
    setLoadingConversation(true)
    setChatError(null)
    setNotice('')
    try {
      const result = await getAiConversation(id)
      const loadedId = conversationIdOf(result) || id
      setConversationId(loadedId)
      setMessages(normalizeMessages(result?.messages))
    } catch (error) {
      setChatError({ kind: errorKind(error), message: error.message })
    } finally {
      setLoadingConversation(false)
    }
  }

  async function clearChat() {
    if (!conversationId) {
      startNewChat()
      return
    }
    if (!window.confirm('Delete this conversation from your account?')) return
    setDeleting(true)
    setChatError(null)
    try {
      await deleteAiConversation(conversationId)
      setConversations((current) => current.filter((item) => conversationIdOf(item) !== conversationId))
      startNewChat()
      setNotice('Conversation deleted from your account.')
    } catch (error) {
      setChatError({ kind: errorKind(error), message: error.message })
    } finally {
      setDeleting(false)
    }
  }

  async function submitMessage(value = draft) {
    const content = value.trim()
    if (!content || sending || loadingConversation) return
    messageSequenceRef.current += 1
    const userMessage = { id: `pending-user-${messageSequenceRef.current}`, role: 'user', content }
    setMessages((current) => [...current, userMessage])
    setDraft('')
    setSending(true)
    setChatError(null)
    setNotice('')
    try {
      const result = await sendAiMessage({ message: content, conversationId: conversationId || undefined })
      const reply = result?.reply || result?.assistantMessage?.content
      if (typeof reply !== 'string' || !reply.trim()) throw new AiAssistantApiError('The AI service returned no response. Please try again.', { code: 'invalid_response' })
      const newId = result?.conversationId || conversationIdOf(result?.conversation) || conversationId
      setConversationId(newId)
      const responseMessages = normalizeMessages(result?.conversation?.messages)
      if (responseMessages.length) setMessages(responseMessages)
      else setMessages((current) => [...current, { id: `assistant-${messageSequenceRef.current}`, role: 'assistant', content: reply }])
      try {
        const updated = await listAiConversations()
        setConversations(updated)
        setPageError(null)
      } catch (error) {
        setPageError({ kind: errorKind(error), message: error.message })
      }
    } catch (error) {
      setChatError({ kind: errorKind(error), message: error.message })
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submitMessage()
    }
  }

  return (
    <main className="dashboard-page ai-assistant-page">
      <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} />
      <section className="dashboard-main">
        <DashboardHeader search={search} setSearch={setSearch} user={{ fullName: displayName, firstName, initials }} onLogout={logout} />
        <div className="ai-content">
          <div className="ai-heading"><button className="ai-mobile-menu" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>☰</button><div><h1>AI Health Assistant</h1><p>Ask general health questions or discuss information you share in chat.</p></div></div>

          {pageError && <div className={`ai-alert ${pageError.kind}`} role="status"><AlertCircle size={17} /><div><strong>{pageError.kind === 'unauthorized' ? 'Backend sign-in required' : pageError.kind === 'connection_unavailable' || pageError.kind === 'invalid_response' ? 'AI service unavailable' : 'Could not load conversations'}</strong><p>{pageError.message}{pageError.kind === 'unauthorized' ? ' Sign in through the backend to use the assistant.' : ''}</p></div><button type="button" onClick={() => { setLoadingList(true); setPageError(null); listAiConversations().then((items) => setConversations(items)).catch((error) => setPageError({ kind: errorKind(error), message: error.message })).finally(() => setLoadingList(false)) }}>Retry</button></div>}
          {notice && <div className="ai-notice" role="status"><Check size={15} />{notice}</div>}

          <div className="ai-chat-layout">
            <section className="ai-chat-panel" aria-label="AI health assistant chat">
              <div className="ai-chat-toolbar"><div><span className="ai-bot-icon"><Bot size={18} /></span><div><strong>MedSmart Assistant</strong><small>{pageError?.kind === 'connection_unavailable' ? 'Backend connection unavailable' : 'Informational guidance only'}</small></div></div><button type="button" className="ai-clear-button" onClick={clearChat} disabled={deleting || sending}>{deleting ? <LoaderCircle className="ai-spin" size={14} /> : <Trash2 size={14} />}{conversationId ? 'Delete chat' : 'Clear chat'}</button></div>

              <div className="ai-message-list" ref={messageListRef} aria-live="polite">
                {!messages.length && !loadingConversation && <div className="ai-welcome"><img className="ai-welcome-robot" src={aiRobot} alt="Friendly MedSmart AI assistant robot" /><h2>Hello, {firstName}</h2><p>Ask a general health question or choose a suggestion below. The assistant will answer only when the AI backend is connected.</p><div className="ai-suggestions">{suggestedQuestions.map((question) => <button type="button" key={question} onClick={() => submitMessage(question)} disabled={sending || Boolean(pageError?.kind === 'unauthorized')}><CircleHelp size={14} />{question}<ChevronRight size={14} /></button>)}</div></div>}
                {loadingConversation && <div className="ai-inline-loading"><LoaderCircle className="ai-spin" size={19} /> Loading conversation…</div>}
                {messages.map((message) => <article className={`ai-message ${message.role}`} key={message.id}><span className="ai-message-avatar">{message.role === 'assistant' ? <Bot size={16} /> : initials}</span><div className="ai-message-body"><span className="ai-message-author">{message.role === 'assistant' ? 'MedSmart Assistant' : firstName}</span>{message.role === 'assistant' ? <AssistantMarkdown content={message.content} /> : <p>{message.content}</p>}{message.createdAt && <small><Clock3 size={11} />{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>}</div></article>)}
                {sending && <div className="ai-message assistant"><span className="ai-message-avatar"><Bot size={16} /></span><div className="ai-message-body"><span className="ai-message-author">MedSmart Assistant</span><div className="ai-typing"><i /><i /><i /><span>Generating response…</span></div></div></div>}
              </div>

              {chatError && <div className="ai-chat-error" role="alert"><AlertCircle size={15} /><span>{chatError.message}{chatError.kind === 'unauthorized' ? ' Sign in through the connected backend to use AI chat.' : ''}</span><button type="button" onClick={() => setChatError(null)} aria-label="Dismiss error">×</button></div>}
              <form className="ai-composer" onSubmit={(event) => { event.preventDefault(); submitMessage() }}><textarea ref={textareaRef} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleKeyDown} placeholder="Ask a health question…" aria-label="Message the AI health assistant" rows="1" disabled={sending || loadingConversation} /><button type="submit" disabled={!draft.trim() || sending || loadingConversation} aria-label="Send message">{sending ? <LoaderCircle className="ai-spin" size={17} /> : <Send size={17} />}</button><small>Enter to send · Shift+Enter for a new line</small></form>
            </section>

            <aside className="ai-history-panel" aria-label="Conversation history"><div className="ai-history-heading"><div><MessageCircle size={16} /><h2>Conversations</h2></div><button type="button" aria-label="Start new chat" onClick={startNewChat}><Plus size={15} /></button></div>{loadingList ? <p className="ai-history-empty"><LoaderCircle className="ai-spin" size={15} /> Loading…</p> : visibleConversations.length ? <div className="ai-conversation-list">{visibleConversations.map((conversation) => { const id = conversationIdOf(conversation); return <button type="button" key={id} className={`ai-conversation-item${id === conversationId ? ' active' : ''}`} onClick={() => openConversation(id)}><strong>{conversation.title || 'Health conversation'}</strong><small>{conversation.updatedAt ? new Date(conversation.updatedAt).toLocaleDateString() : 'Saved conversation'}</small></button> })}</div> : <p className="ai-history-empty">{pageError ? 'History is unavailable until the AI backend connects.' : 'Your server-saved conversations will appear here.'}</p>}</aside>
          </div>

          <div className="ai-safety-note"><ShieldAlert size={16} /><p>AI responses are informational and are not a diagnosis or medically verified advice. Do not change prescribed treatment based on chat. For personal decisions, consult a qualified healthcare professional. For severe or emergency symptoms, contact local emergency services.</p></div>
          <p className="ai-demo-caption">For questions about your saved health information, the assistant uses only relevant records from your signed-in account.</p>
        </div>
      </section>
    </main>
  )
}

export default AiAssistant
