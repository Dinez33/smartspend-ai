import React, { useState } from 'react';
import { Upload, LayoutDashboard, List, CircleDot } from 'lucide-react';
import UploadZone from './components/UploadZone';
import Dashboard from './components/Dashboard';
import TransactionsTable from './components/TransactionsTable';
import ChatBot from './components/ChatBot';

export default function App() {
  const [activeTab, setActiveTab] = useState('upload-section');
  const [sessionId, setSessionId] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [metadata, setMetadata] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);
  const [fileName, setFileName] = useState('');

  // Handle successful parsing from backend upload
  const handleUploadSuccess = async (result, uploadedFileName) => {
    setSessionId(result.session_id);
    setTransactions(result.transactions);
    setMetadata(result.metadata);
    setFileName(uploadedFileName);
    setError(null);

    // Call analysis endpoint
    try {
      const response = await fetch('/api/analysis', {
        method: 'GET',
        headers: {
          'X-Session-ID': result.session_id
        }
      });

      if (!response.ok) {
        throw new Error('Failed to load transaction insights.');
      }

      const analysisData = await response.json();
      setAnalysis(analysisData);

      // Auto switch to dashboard once fully processed
      setActiveTab('dashboard-section');
    } catch (err) {
      setError(`Notice: Loaded statement, but failed to compile AI summaries. Local list is viewable under Transactions. Detail: ${err.message}`);
      setActiveTab('transactions-section');
    }
  };

  const handleTabChange = (tabId) => {
    if (!sessionId && tabId !== 'upload-section') return; // Restrict until upload is complete
    setActiveTab(tabId);
  };

  // Compute page headers dynamically
  const getHeaderDetails = () => {
    switch (activeTab) {
      case 'upload-section':
        return {
          title: 'Upload Bank/UPI Statement',
          subtitle: 'Initialize parser by dragging HDFC, ICICI, SBI or UPI exports below.'
        };
      case 'dashboard-section':
        return {
          title: 'Financial Analytics & Insights',
          subtitle: 'Groq Llama 3.3 spend aggregates, outliers, and professional financial reviews.'
        };
      case 'transactions-section':
        return {
          title: 'Ledger Registry',
          subtitle: 'Chronological transaction logs extracted from raw document tables.'
        };
      default:
        return { title: 'SmartSpend AI', subtitle: '' };
    }
  };

  const headers = getHeaderDetails();

  return (
    <div className="dark-theme">
      {/* Background radial blurs */}
      <div className="orb orb-1"></div>
      <div className="orb orb-2"></div>
      <div className="orb orb-3"></div>

      <div className="app-container">
        {/* Sidebar panel */}
        <aside className="sidebar">
          <div className="brand">
            <svg className="logo-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3h12" />
              <path d="M6 8h12" />
              <path d="M6 13h4.5a4.5 4.5 0 0 0 0-9" />
              <path d="M10.5 13 18 21" />
            </svg>
            <h3>SmartSpend AI</h3>
          </div>

          <nav className="nav-menu">
            <button
              className={`nav-item ${activeTab === 'upload-section' ? 'active' : ''}`}
              onClick={() => handleTabChange('upload-section')}
            >
              <Upload size={18} />
              <span>Upload File</span>
            </button>

            <button
              className={`nav-item ${!sessionId ? 'disabled' : ''} ${activeTab === 'dashboard-section' ? 'active' : ''}`}
              onClick={() => handleTabChange('dashboard-section')}
              disabled={!sessionId}
            >
              <LayoutDashboard size={18} />
              <span>Dashboard</span>
            </button>

            <button
              className={`nav-item ${!sessionId ? 'disabled' : ''} ${activeTab === 'transactions-section' ? 'active' : ''}`}
              onClick={() => handleTabChange('transactions-section')}
              disabled={!sessionId}
            >
              <List size={18} />
              <span>Transactions</span>
            </button>
          </nav>

          <div className="user-status-card">
            <div className={`status-indicator ${sessionId ? 'online' : 'offline'}`}></div>
            <div className="status-info">
              <p className="status-label">Active Session</p>
              <p className="status-value">{sessionId ? fileName.substring(0, 15) + (fileName.length > 15 ? '...' : '') : 'No File Loaded'}</p>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="main-content">
          <header className="main-header">
            <div className="header-titles">
              <h1>{headers.title}</h1>
              <p className="subtitle">{headers.subtitle}</p>
            </div>

            {analysis && (
              <div className="balance-badge">
                <span className="badge-label">Monthly Savings Balance</span>
                <span className="badge-value" style={{ color: analysis.net_savings >= 0 ? 'var(--color-credit)' : 'var(--color-debit)' }}>
                  ₹{(analysis.total_credit - analysis.total_debit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </header>

          {/* Error Banner */}
          {error && (
            <div className="error-banner">
              <CircleDot size={20} />
              <span>{error}</span>
            </div>
          )}

          {/* Active Views Switch */}
          {activeTab === 'upload-section' && (
            <UploadZone onUploadSuccess={handleUploadSuccess} onError={setError} />
          )}

          {activeTab === 'dashboard-section' && (
            <Dashboard analysis={analysis} />
          )}

          {activeTab === 'transactions-section' && (
            <TransactionsTable transactions={transactions} />
          )}
        </main>

        {/* Floating Chat widget */}
        <ChatBot sessionId={sessionId} />
      </div>
    </div>
  );
}
