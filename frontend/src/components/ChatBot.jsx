import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send } from 'lucide-react';

export default function ChatBot({ sessionId }) {
  const [collapsed, setCollapsed] = useState(true);
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: "Hello! I am SmartSpend AI. Upload your bank statement to start analyzing. Once loaded, you can ask me questions about your transaction patterns!"
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showUnread, setShowUnread] = useState(false);

  const messagesEndRef = useRef(null);

  // Focus and trigger notify when session loads
  useEffect(() => {
    if (sessionId) {
      setMessages([
        {
          sender: 'bot',
          text: "SmartSpend AI initialized! I have loaded your transactions. What would you like to analyze? Here are some quick starting options:"
        }
      ]);
      setShowUnread(true);
    }
  }, [sessionId]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleToggle = () => {
    setCollapsed(!collapsed);
    setShowUnread(false);
  };

  const submitQuery = async (queryText) => {
    if (!queryText.trim() || !sessionId) return;

    // Append user message
    setMessages(prev => [...prev, { sender: 'user', text: queryText }]);
    setInputValue('');
    setIsTyping(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId
        },
        body: JSON.stringify({ query: queryText })
      });

      if (!response.ok) {
        throw new Error('API failure');
      }

      const data = await response.json();
      setIsTyping(false);
      setMessages(prev => [...prev, { sender: 'bot', text: data.response }]);
    } catch (err) {
      setIsTyping(false);
      setMessages(prev => [...prev, { sender: 'bot', text: "Sorry, I had trouble analyzing your statement data. Please try again." }]);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      submitQuery(inputValue);
    }
  };

  const askQuickQuestion = (question) => {
    submitQuery(question);
  };

  return (
    <div className={`chatbot-widget ${collapsed ? 'collapsed' : ''}`}>
      <button className="chat-toggle-btn" type="button" onClick={handleToggle}>
        {collapsed ? <MessageSquare size={20} /> : <X size={20} />}
        {showUnread && <span className="badge">1</span>}
      </button>

      <div className="chat-window">
        <div className="chat-header">
          <div className="chat-bot-details">
            <h4>SmartSpend AI</h4>
            <span style={{ color: sessionId ? 'var(--color-credit)' : '#6b7280' }}>
              {sessionId ? '● Statement Loaded' : '○ Standby (Upload statement)'}
            </span>
          </div>
        </div>

        <div className="chat-messages">
          {messages.map((msg, index) => (
            <div key={index} className={`chat-message ${msg.sender === 'user' ? 'user-msg' : 'bot-msg'}`}>
              <p>{msg.text}</p>
              {index === 0 && !sessionId && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#6b7280' }}>
                  Awaiting statement file upload...
                </div>
              )}
              {msg.text.includes("What would you like to analyze?") && sessionId && (
                <div className="quick-question-chips">
                  <button className="chip" onClick={() => askQuickQuestion('How much did I spend on food delivery?')}>
                    Food Delivery spends?
                  </button>
                  <button className="chip" onClick={() => askQuickQuestion('List my transactions above ₹5000')}>
                    Payments &gt; ₹5000?
                  </button>
                  <button className="chip" onClick={() => askQuickQuestion('Show all my tapri chai transactions')}>
                    Chai transactions?
                  </button>
                </div>
              )}
            </div>
          ))}
          {isTyping && (
            <div className="chat-message bot-msg">
              <span style={{ opacity: 0.5 }}>SmartSpend AI is analyzing...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-bar">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={sessionId ? "Ask about your statement..." : "Upload statement first..."}
            disabled={!sessionId}
          />
          <button
            onClick={() => submitQuery(inputValue)}
            disabled={!sessionId || !inputValue.trim()}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
