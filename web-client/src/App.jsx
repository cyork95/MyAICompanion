import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Settings, 
  Bot, 
  User, 
  RefreshCw, 
  Shield, 
  HelpCircle, 
  Trash2, 
  Sliders,
  Sparkles,
  Menu,
  X,
  Key
} from 'lucide-react';
import Companion3D from './components/Companion3D';

export default function App() {
  // Load initial settings from Env or LocalStorage
  const defaultApiUrl = import.meta.env.VITE_API_URL || 'https://ai.yorkdevelops.com/api';
  const defaultApiKey = import.meta.env.VITE_API_KEY || '';
  const defaultModel = import.meta.env.VITE_DEFAULT_MODEL || 'gpt-4o'; // fallback

  const [apiUrl, setApiUrl] = useState(() => localStorage.getItem('cephalon_api_url') || defaultApiUrl);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('active_api_key') || localStorage.getItem('cephalon_api_key') || defaultApiKey);
  const [activeModel, setActiveModel] = useState(() => localStorage.getItem('cephalon_active_model') || defaultModel);
  const [models, setModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('disconnected'); // 'connected' | 'disconnected' | 'connecting'

  // Companion UI state
  const [companionType, setCompanionType] = useState(() => localStorage.getItem('cephalon_type') || 'riven'); // 'riven' | 'vesper'
  const [companionState, setCompanionState] = useState('idle'); // 'idle' | 'thinking' | 'speaking'

  // Chat interface state
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('cephalon_messages');
    return saved ? JSON.parse(saved) : [
      { 
        id: 'welcome', 
        role: 'assistant', 
        content: companionType === 'riven' 
          ? "Operator! Riven is online and ready. How may this humble Cephalon assist your quest... I mean, your coding today?" 
          : "Ah, Hunter. I am Cephalon Vesper. Together we shall synthesize knowledge. What target shall we investigate?" 
      }
    ];
  });
  
  const [inputMessage, setInputMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSettings, setShowSettings] = useState(true);
  const [systemPrompt, setSystemPrompt] = useState('You are the helpful AI companion Cephalon.');
  const [showKeyModal, setShowKeyModal] = useState(false);

  const feedEndRef = useRef(null);

  // Check if API Key is configured on mount, if not prompt the user
  useEffect(() => {
    if (!apiKey) {
      setShowKeyModal(true);
    }
  }, []);

  // Expose automation controls globally for QA recording
  useEffect(() => {
    window.cephalonAutomation = {
      setCompanionState,
      setCompanionType,
      setActiveModel,
      setMessages,
      setInputMessage,
      setIsGenerating,
      triggerStreamingResponse: (text) => {
        setIsGenerating(true);
        setCompanionState('speaking');
        const id = Date.now().toString();
        setMessages(prev => [...prev, { id, role: 'assistant', content: '' }]);
        
        let currentText = '';
        let index = 0;
        const interval = setInterval(() => {
          if (index < text.length) {
            currentText += text[index];
            setMessages(prev => prev.map(m => m.id === id ? { ...m, content: currentText } : m));
            index++;
          } else {
            clearInterval(interval);
            setIsGenerating(false);
            setCompanionState('idle');
          }
        }, 80); // Stream text character by character
      }
    };
  }, []);  // Synchronize CSS theme and backend API target model when companion changes
  useEffect(() => {
    const root = document.documentElement;
    if (companionType === 'riven') {
      root.style.setProperty('--active-primary', 'var(--riven-primary)');
      root.style.setProperty('--active-glow', 'var(--riven-glow)');
      root.style.setProperty('--active-bg', 'var(--riven-bg)');
      root.style.setProperty('--active-bg-solid', 'rgba(6, 18, 36, 0.75)');
      root.style.setProperty('--active-border', 'var(--riven-border)');
      root.style.setProperty('--active-border-hover', 'rgba(0, 240, 255, 0.5)');
      root.style.setProperty('--active-text', 'var(--riven-text)');
      
      // Auto-target Cephalon Riven backend model
      setActiveModel('riven-google');
    } else {
      root.style.setProperty('--active-primary', 'var(--vesper-primary)');
      root.style.setProperty('--active-glow', 'var(--vesper-glow)');
      root.style.setProperty('--active-bg', 'var(--vesper-bg)');
      root.style.setProperty('--active-bg-solid', 'rgba(24, 12, 4, 0.75)');
      root.style.setProperty('--active-border', 'var(--vesper-border)');
      root.style.setProperty('--active-border-hover', 'rgba(255, 157, 0, 0.5)');
      root.style.setProperty('--active-text', 'var(--vesper-text)');
      
      // Auto-target Cephalon Vesper backend model
      setActiveModel('vesper-rogue');
    }
    localStorage.setItem('cephalon_type', companionType);
  }, [companionType]);
  // Persist messages and configurations
  useEffect(() => {
    localStorage.setItem('cephalon_messages', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('cephalon_api_url', apiUrl);
    localStorage.setItem('cephalon_api_key', apiKey);
    localStorage.setItem('active_api_key', apiKey);
    localStorage.setItem('cephalon_active_model', activeModel);
  }, [apiUrl, apiKey, activeModel]);

  // Fetch available models from backend on startup or when API key/url changes
  const fetchModels = async () => {
    if (!apiUrl) return;
    setConnectionStatus('connecting');
    setModelsLoading(true);
    try {
      const headers = {
        'Content-Type': 'application/json'
      };
      if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }

      // Check models endpoint
      const response = await fetch(`${apiUrl}/models`, {
        method: 'GET',
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}`);
      }

      const data = await response.json();
      let list = [];
      if (data && Array.isArray(data.data)) {
        list = data.data;
      } else if (data && Array.isArray(data.models)) {
        list = data.models;
      } else if (Array.isArray(data)) {
        list = data;
      }

      if (list.length > 0) {
        setModels(list);
        setConnectionStatus('connected');
        // If active model is not in the list, set to the first available one (preserving Cephalon preset overrides)
        const modelIds = list.map(m => m.id);
        if (activeModel !== 'riven-google' && activeModel !== 'vesper-rogue' && !modelIds.includes(activeModel)) {
          setActiveModel(modelIds[0]);
        }
      } else {
        setModels([]);
        setConnectionStatus('disconnected');
      }
    } catch (err) {
      console.error("Failed to fetch models:", err);
      setConnectionStatus('disconnected');
    } finally {
      setModelsLoading(false);
    }
  };

  useEffect(() => {
    fetchModels();
  }, [apiUrl, apiKey]);

  // Auto Scroll chat feed
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  // Send message
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || isGenerating) return;

    const userMsg = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage
    };

    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setIsGenerating(true);
    setCompanionState('thinking');

    // Create a temporary message slot for the streaming response
    const assistantMsgId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, {
      id: assistantMsgId,
      role: 'assistant',
      content: ''
    }]);

    try {
      const headers = {
        'Content-Type': 'application/json'
      };
      if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }

      // Format standard completions request body
      const body = {
        model: activeModel,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map(m => ({ role: m.role, content: m.content })),
          { role: 'user', content: userMsg.content }
        ],
        stream: true
      };

      const response = await fetch(`${apiUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Request failed with status ${response.status}: ${errorText}`);
      }

      setCompanionState('speaking');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let assistantResponse = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        
        // Save the incomplete last line back to buffer
        buffer = lines.pop();

        for (const line of lines) {
          const cleanLine = line.trim();
          if (!cleanLine) continue;

          // SSE format: data: {...}
          if (cleanLine.startsWith('data: ')) {
            const dataStr = cleanLine.slice(6);
            if (dataStr === '[DONE]') continue;

            try {
              const parsed = JSON.parse(dataStr);
              const content = parsed.choices?.[0]?.delta?.content || '';
              if (content) {
                assistantResponse += content;
                setMessages(prev => prev.map(m => 
                  m.id === assistantMsgId ? { ...m, content: assistantResponse } : m
                ));
              }
            } catch (e) {
              // Ignore parser errors for trailing/control chunks
            }
          }
        }
      }

      // Clean up final trailing buffer if there is any
      if (buffer && buffer.startsWith('data: ')) {
        try {
          const parsed = JSON.parse(buffer.slice(6));
          const content = parsed.choices?.[0]?.delta?.content || '';
          if (content) {
            assistantResponse += content;
            setMessages(prev => prev.map(m => 
              m.id === assistantMsgId ? { ...m, content: assistantResponse } : m
            ));
          }
        } catch (e) {}
      }

    } catch (error) {
      console.error("Streaming error:", error);
      setMessages(prev => prev.map(m => 
        m.id === assistantMsgId 
          ? { ...m, content: `Error: Unable to connect to Cephalon backend. Details: ${error.message}` } 
          : m
      ));
    } finally {
      setIsGenerating(false);
      setCompanionState('idle');
    }
  };

  const clearChat = () => {
    if (window.confirm("Are you sure you want to clear the conversation log?")) {
      const initialWelcome = companionType === 'riven' 
        ? "Operator! Riven is online and ready. How may this humble Cephalon assist your quest... I mean, your coding today?" 
        : "Ah, Hunter. I am Cephalon Vesper. Together we shall synthesize knowledge. What target shall we investigate?";
      
      setMessages([
        { id: 'welcome', role: 'assistant', content: initialWelcome }
      ]);
    }
  };

  return (
    <div className="app-container">
      {/* Background digital grid */}
      <div className="cyber-grid" />

      {/* 3D Visual WebGL Companion background */}
      <Companion3D companionType={companionType} companionState={companionState} />

      {/* Interface Overlay */}
      <div className="ui-overlay">
        
        {/* Top Header Bar */}
        <header className="header-bar glass-panel interactive">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Sparkles size={24} style={{ color: 'var(--active-primary)' }} />
            <div>
              <h1 className="orbitron-font" style={{ fontSize: '1.2rem', fontWeight: 900, textTransform: 'uppercase' }}>
                Cephalon {companionType}
              </h1>
              <p className="mono-font" style={{ fontSize: '0.75rem', opacity: 0.6 }}>
                AI Companion Hub v2.0
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }} className="interactive">
            <div style={{ display: 'flex', alignItems: 'center', fontSize: '0.85rem' }}>
              <span className={`status-dot ${connectionStatus === 'disconnected' ? 'disconnected' : ''}`} />
              <span className="mono-font" style={{ textTransform: 'uppercase', opacity: 0.8 }}>
                {connectionStatus === 'connected' ? 'ONLINE' : (connectionStatus === 'connecting' ? 'SYNCING...' : 'OFFLINE')}
              </span>
            </div>

            <button 
              className="action-btn" 
              onClick={() => setShowSettings(!showSettings)}
              title="Toggle Configuration Panel"
              style={{ padding: '0.5rem' }}
            >
              {showSettings ? <X size={18} /> : <Settings size={18} />}
            </button>
          </div>
        </header>

        {/* Dashboard Grid */}
        <div className="main-grid">
          
          {/* Collapsible Left Settings Sidebar */}
          {showSettings && (
            <aside className="sidebar-panel glass-panel interactive" style={{ padding: '1.25rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '1.25rem', overflowY: 'auto' }}>
              <div>
                <h3 className="orbitron-font" style={{ fontSize: '0.9rem', marginBottom: '0.75rem', borderBottom: '1px solid var(--active-border)', paddingBottom: '0.35rem', color: 'var(--active-primary)' }}>
                  COMPANION SYNTHESIS
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <button 
                    className="action-btn"
                    onClick={() => setCompanionType('riven')}
                    style={{ 
                      background: companionType === 'riven' ? 'var(--riven-primary)' : 'rgba(255,255,255,0.05)',
                      color: companionType === 'riven' ? '#000' : '#fff',
                      borderColor: companionType === 'riven' ? 'var(--riven-primary)' : 'transparent',
                      fontWeight: 600
                    }}
                  >
                    Cephalon Riven
                  </button>
                  <button 
                    className="action-btn"
                    onClick={() => setCompanionType('vesper')}
                    style={{ 
                      background: companionType === 'vesper' ? 'var(--vesper-primary)' : 'rgba(255,255,255,0.05)',
                      color: companionType === 'vesper' ? '#000' : '#fff',
                      borderColor: companionType === 'vesper' ? 'var(--vesper-primary)' : 'transparent',
                      fontWeight: 600
                    }}
                  >
                    Cephalon Vesper
                  </button>
                </div>
              </div>

              <div>
                <h3 className="orbitron-font" style={{ fontSize: '0.9rem', marginBottom: '0.75rem', borderBottom: '1px solid var(--active-border)', paddingBottom: '0.35rem', color: 'var(--active-primary)' }}>
                  ENDPOINT SETUP
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div>
                    <label className="mono-font" style={{ fontSize: '0.75rem', opacity: 0.7, display: 'block', marginBottom: '0.25rem' }}>API Endpoint</label>
                    <input 
                      type="text" 
                      className="text-input" 
                      value={apiUrl} 
                      onChange={(e) => setApiUrl(e.target.value)} 
                      placeholder="https://ai.yorkdevelops.com/api"
                      style={{ width: '100%', padding: '0.5rem' }}
                    />
                  </div>
                  <div>
                    <label className="mono-font" style={{ fontSize: '0.75rem', opacity: 0.7, display: 'block', marginBottom: '0.25rem' }}>WebUI API Token</label>
                    <input 
                      type="password" 
                      className="text-input" 
                      value={apiKey} 
                      onChange={(e) => setApiKey(e.target.value)} 
                      placeholder="sk-..."
                      style={{ width: '100%', padding: '0.5rem' }}
                    />
                  </div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h3 className="orbitron-font" style={{ fontSize: '0.9rem', color: 'var(--active-primary)' }}>
                    ACTIVE MODEL
                  </h3>
                  <button 
                    onClick={fetchModels} 
                    className="action-btn"
                    style={{ padding: '0.25rem', border: 'none', background: 'transparent' }}
                    disabled={modelsLoading}
                    title="Reload available models"
                  >
                    <RefreshCw size={14} className={modelsLoading ? 'spin-anim' : ''} />
                  </button>
                </div>
                {models.length > 0 ? (
                  <select 
                    className="settings-select" 
                    value={activeModel} 
                    onChange={(e) => setActiveModel(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    {!models.some(m => m.id === activeModel) && (
                      <option value={activeModel}>{activeModel} (Cephalon Direct)</option>
                    )}
                    {models.map(model => (
                      <option key={model.id} value={model.id}>{model.id}</option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize: '0.8rem', opacity: 0.5, fontStyle: 'italic' }}>
                    {modelsLoading ? "Fetching models..." : "No models found. Check endpoint/token."}
                  </div>
                )}
              </div>

              <div>
                <h3 className="orbitron-font" style={{ fontSize: '0.9rem', marginBottom: '0.75rem', borderBottom: '1px solid var(--active-border)', paddingBottom: '0.35rem', color: 'var(--active-primary)' }}>
                  SYSTEM MANDATE
                </h3>
                <textarea 
                  className="text-input"
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  style={{ width: '100%', height: '80px', fontSize: '0.8rem', resize: 'none', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <button 
                  className="action-btn" 
                  onClick={clearChat}
                  style={{ width: '100%', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                >
                  <Trash2 size={16} style={{ marginRight: '8px' }} />
                  Reset Memory
                </button>
              </div>
            </aside>
          )}

          {/* Chat Window Overlay */}
          <main className="chat-container glass-panel interactive">
            <div className="message-feed">
              {messages.map((msg) => (
                <div key={msg.id} className={`message-bubble ${msg.role}`}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem', opacity: 0.6 }} className="mono-font">
                    {msg.role === 'user' ? (
                      <>
                        <User size={14} />
                        <span style={{ fontSize: '0.75rem' }}>Operator</span>
                      </>
                    ) : (
                      <>
                        <Bot size={14} />
                        <span style={{ fontSize: '0.75rem' }}>Cephalon</span>
                      </>
                    )}
                  </div>
                  <div style={{ fontSize: '0.95rem', wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                    {msg.content || (isGenerating && messages[messages.length - 1].id === msg.id ? (
                      <span className="mono-font" style={{ color: 'var(--active-primary)' }}>SYNTHESIZING DATA...</span>
                    ) : '')}
                  </div>
                </div>
              ))}
              <div ref={feedEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="chat-input-bar">
              <input 
                type="text" 
                className="text-input" 
                value={inputMessage} 
                onChange={(e) => setInputMessage(e.target.value)} 
                placeholder={isGenerating ? "Cephalon is currently communicating..." : "Formulate inquiry..."}
                disabled={isGenerating}
              />
              <button 
                type="submit" 
                className="action-btn" 
                disabled={!inputMessage.trim() || isGenerating}
              >
                <Send size={18} />
              </button>
            </form>
          </main>

        </div>
      </div>

      {/* Floating API Key Config Button */}
      <button 
        className="action-btn interactive" 
        onClick={() => setShowKeyModal(true)}
        style={{ 
          position: 'fixed', 
          bottom: '1.5rem', 
          left: '1.5rem', 
          zIndex: 100, 
          borderRadius: '50%', 
          padding: '0.85rem',
          boxShadow: '0 0 15px var(--active-glow)'
        }}
        title="Manage API Token Credentials"
      >
        <Key size={20} />
      </button>

      {/* Authentication Key Modal */}
      {showKeyModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(3, 7, 18, 0.85)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div className="glass-panel interactive" style={{
            maxWidth: '450px',
            width: '100%',
            padding: '2rem',
            borderRadius: '16px',
            boxShadow: '0 0 30px var(--active-glow)',
            border: '1px solid var(--active-primary)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <Shield size={24} style={{ color: 'var(--active-primary)' }} />
              <h2 className="orbitron-font" style={{ fontSize: '1.1rem', fontWeight: 900, textTransform: 'uppercase' }}>
                Cephalon Authentication
              </h2>
            </div>
            
            <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: '1.5rem', lineHeight: '1.5' }}>
              To sync your Operator terminal with the Cephalon network at <code className="mono-font" style={{ color: 'var(--active-primary)' }}>{apiUrl}</code>, please provide your Open WebUI API Key.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
              <input 
                type="password"
                className="text-input"
                placeholder="Paste API Key here (sk-...)"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button 
                className="action-btn" 
                onClick={() => {
                  setApiKey('');
                  setShowKeyModal(false);
                }}
                style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }}
              >
                Clear Key
              </button>
              <button 
                className="action-btn"
                onClick={() => setShowKeyModal(false)}
                style={{ 
                  background: 'var(--active-primary)', 
                  color: '#000', 
                  borderColor: 'var(--active-primary)',
                  fontWeight: 600,
                  paddingLeft: '1.5rem',
                  paddingRight: '1.5rem'
                }}
              >
                Sync Terminal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
