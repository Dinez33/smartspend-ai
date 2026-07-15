import React, { useState, useRef } from 'react';
import { UploadCloud, ShieldAlert, CheckCircle } from 'lucide-react';

export default function UploadZone({ onUploadSuccess, onError }) {
  const [password, setPassword] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (file) => {
    setIsLoading(true);
    onError(null);
    setLoadingMsg('Analyzing file type and layout...');

    // Rich progress simulation
    const steps = [
      'Extracting text elements with pdfplumber...',
      'Invoking Groq Llama-3.3-70b-versatile JSON modes...',
      'Categorizing transactions and sorting schedules...'
    ];

    let stepIdx = 0;
    const interval = setInterval(() => {
      if (stepIdx < steps.length) {
        setLoadingMsg(steps[stepIdx]);
        stepIdx++;
      } else {
        clearInterval(interval);
      }
    }, 2000);

    const formData = new FormData();
    formData.append('file', file);
    if (password) {
      formData.append('password', password);
    }

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      clearInterval(interval);

      if (!response.ok) {
        const errorJson = await response.json();
        throw new Error(errorJson.detail || 'Failed to parse statement.');
      }

      const result = await response.json();
      setLoadingMsg('Finalizing analysis stats...');

      // Trigger callback with session details
      await onUploadSuccess(result, file.name);
    } catch (err) {
      clearInterval(interval);
      onError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="glass-card upload-card" style={{ width: '100%' }}>
      <div
        className={`upload-zone ${dragOver ? 'dragover' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current.click()}
      >
        <div className="upload-icon-container">
          <UploadCloud size={32} />
        </div>
        <h3>Drag & drop your statement here</h3>
        <p>Supports HDFC, ICICI, SBI, Paytm, GPay and PhonePe statement PDFs/CSVs/TXTs</p>
        <button className="btn btn-primary" type="button" onClick={(e) => { e.stopPropagation(); fileInputRef.current.click(); }}>
          Browse Files
        </button>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".pdf,.csv,.txt"
          style={{ display: 'none' }}
        />
      </div>

      <div className="upload-options" onClick={(e) => e.stopPropagation()}>
        <div className="input-group">
          <label htmlFor="statement-password">PDF Password (if protected)</label>
          <input
            type="password"
            id="statement-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password for protected HDFC/ICICI statements"
          />
        </div>
      </div>

      {isLoading && (
        <div className="loading-state">
          <div className="spinner"></div>
          <h4>{loadingMsg}</h4>
          <p>Llama 3.3 is structure-cleaning your bank ledger records.</p>
        </div>
      )}

      {/* <div className="doc-guide-card" style={{ width: '100%', textAlign: 'left' }}>
        <h3>💡 Resume Showpiece Highlights</h3>
        <div className="resume-grid">
          <div className="resume-feature">
            <h4>Groq Llama 3.3 Integration</h4>
            <p>Utilizes ultra-fast Llama-3.3-70b-versatile in JSON Mode to dynamically structure raw, messy text records into standardized data schemas.</p>
          </div>
          <div className="resume-feature">
            <h4>Modern React.js Components</h4>
            <p>Built with modular, state-driven hooks, responsive state caching, and unified client-to-API interfaces.</p>
          </div>
          <div className="resume-feature">
            <h4>Container Serverless Architecture</h4>
            <p>Dockerfile optimizes builds dynamically by compiling Vite React builds inside a Node compiler and copying built assets into the FastAPI container.</p>
          </div>
        </div>
      </div> */}
    </div>
  );
}
