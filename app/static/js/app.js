/* ==========================================================================
   SmartSpend AI - Frontend Controller (State management, Charts, Upload, Chat)
   ========================================================================== */

// App State
let appState = {
    sessionId: null,
    transactions: [],
    analysis: null,
    activeTab: 'upload-section'
};

// Chart Instance
let categoryChartInstance = null;

// Initialize on DOM Load
document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initDragAndDrop();
    initChat();
    initFilters();
});

/* ==========================================================================
   Navigation Controller
   ========================================================================== */
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            if (item.classList.contains('disabled')) return;

            const targetTab = item.getAttribute('data-tab');
            switchTab(targetTab);
        });
    });
}

function switchTab(tabId) {
    // Hide all tab contents
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    // Deactivate all nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    // Show target tab
    const targetElement = document.getElementById(tabId);
    if (targetElement) {
        targetElement.classList.add('active');
        appState.activeTab = tabId;
    }

    // Activate nav menu link
    const activeNav = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
    if (activeNav) {
        activeNav.classList.add('active');
    }

    // Update headers based on tab
    const pageTitle = document.getElementById('page-title');
    const pageSubtitle = document.getElementById('page-subtitle');

    if (tabId === 'upload-section') {
        pageTitle.innerText = "Upload Bank/UPI Statement";
        pageSubtitle.innerText = "Upload your PDF, CSV or TXT statement to initialize AI parsing.";
    } else if (tabId === 'dashboard-section') {
        pageTitle.innerText = "Financial Analytics & Insights";
        pageSubtitle.innerText = "AI analysis of your transactions, anomaly detection, and Indian spending patterns.";
    } else if (tabId === 'transactions-section') {
        pageTitle.innerText = "Transaction Ledger";
        pageSubtitle.innerText = "Searchable records of all parsed transactions.";
    }
}

function enableTabs() {
    document.getElementById('nav-dashboard').classList.remove('disabled');
    document.getElementById('nav-transactions').classList.remove('disabled');
}

/* ==========================================================================
   Drag & Drop / File Upload Handler
   ========================================================================== */
function initDragAndDrop() {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');

    // Trigger file input click when clicking browse
    dropZone.querySelector('.btn').addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
    });

    dropZone.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            handleFileUpload(fileInput.files[0]);
        }
    });

    // Drag events
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.remove('dragover');
        }, false);
    });

    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });
}

async function handleFileUpload(file) {
    const passwordInput = document.getElementById('statement-password');
    const errorBanner = document.getElementById('upload-error');
    const loadingState = document.getElementById('upload-loading');
    const loadingMsg = document.getElementById('loading-msg');

    errorBanner.classList.add('hide');
    loadingState.classList.remove('hide');

    // Update messages to make experience feel rich & responsive
    loadingMsg.innerText = "Analyzing file type & layout...";

    setTimeout(() => {
        if (!loadingState.classList.contains('hide')) {
            loadingMsg.innerText = "Running pdfplumber text extraction...";
        }
    }, 1500);

    setTimeout(() => {
        if (!loadingState.classList.contains('hide')) {
            loadingMsg.innerText = "Invoking Gemini 2.5 Flash structured schemas...";
        }
    }, 3500);

    const formData = new FormData();
    formData.append('file', file);
    if (passwordInput.value) {
        formData.append('password', passwordInput.value);
    }

    try {
        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || "Upload parsing failed.");
        }

        const data = await response.json();

        // Update App State
        appState.sessionId = data.session_id;
        appState.transactions = data.transactions;

        // Update Sidebar/Status indicators
        const statusDot = document.getElementById('status-dot');
        const statusText = document.getElementById('status-text');
        statusDot.className = "status-indicator online";
        statusText.innerText = file.name.substring(0, 15) + (file.name.length > 15 ? '...' : '');

        // Fetch AI Analysis immediately
        loadingMsg.innerText = "Generating AI parent insights & anomalies...";
        await fetchAIAnalysis();

        // Setup visual assets
        renderTransactionsTable();
        enableTabs();

        // Hide loading
        loadingState.classList.add('hide');

        // Switch tab to Dashboard
        switchTab('dashboard-section');

        // Show notification on chatbot widget
        showChatAlert();

    } catch (error) {
        loadingState.classList.add('hide');
        errorBanner.classList.remove('hide');
        document.getElementById('error-text').innerText = error.message;
    }
}

/* ==========================================================================
   AI Insights & Dashboard Analytics
   ========================================================================== */
async function fetchAIAnalysis() {
    try {
        const response = await fetch('/api/analysis', {
            method: 'GET',
            headers: {
                'X-Session-ID': appState.sessionId
            }
        });

        if (!response.ok) {
            throw new Error("Failed to load AI analytics.");
        }

        const analysis = await response.json();
        appState.analysis = analysis;

        // Populate KPIs
        document.getElementById('val-income').innerText = formatCurrency(analysis.total_credit);
        document.getElementById('val-spend').innerText = formatCurrency(analysis.total_debit);

        const netSavings = analysis.net_savings;
        const valSavings = document.getElementById('val-savings');
        valSavings.innerText = formatCurrency(netSavings);
        if (netSavings < 0) {
            valSavings.style.color = "var(--color-debit)";
        } else {
            valSavings.style.color = "var(--color-credit)";
        }

        document.getElementById('val-savings-rate').innerText = `Savings rate: ${analysis.savings_rate.toFixed(1)}%`;

        // Header available balance (Demo shortcut - net savings)
        const headerBalance = document.getElementById('header-balance');
        const headerVal = document.getElementById('header-balance-val');
        headerBalance.classList.remove('hide');
        headerVal.innerText = formatCurrency(analysis.total_credit - analysis.total_debit);

        // Chai spends
        document.getElementById('val-chai').innerText = formatCurrency(analysis.indian_insights.tapri_chai_total);
        document.getElementById('val-chai-count').innerText = `${analysis.indian_insights.tapri_chai_count} UPI payments < ₹100`;

        // Desi Metrics
        document.getElementById('val-desi-food').innerText = formatCurrency(analysis.indian_insights.food_delivery_total);
        document.getElementById('val-desi-grocery').innerText = formatCurrency(analysis.indian_insights.grocery_app_total);
        document.getElementById('val-desi-invest').innerText = formatCurrency(analysis.indian_insights.investment_total);

        // Desi Parent Remarks
        document.getElementById('val-witty-remark').innerText = `"${analysis.indian_insights.witty_remark}"`;
        document.getElementById('val-financial-tip').innerText = analysis.indian_insights.financial_tip;

        // Render Anomalies
        renderAnomalies(analysis.anomalies);

        // Render category breakdown chart
        renderCategoryChart(analysis.category_breakdown);

    } catch (error) {
        console.error(error);
        alert("Warning: Could not compile AI insights, displaying local analytics only.");
    }
}

function renderAnomalies(anomalies) {
    const container = document.getElementById('anomalies-list-container');
    container.innerHTML = "";

    const countBadge = document.getElementById('anomaly-count');
    countBadge.innerText = `${anomalies.length} Flagged`;

    if (anomalies.length === 0) {
        container.innerHTML = `<div class="empty-list-placeholder">No unusual activity detected by Gemini! Keep it up.</div>`;
        return;
    }

    anomalies.forEach(item => {
        const element = document.createElement('div');
        element.className = "anomaly-item";

        const severityClass = (item.severity || 'info').toLowerCase();

        element.innerHTML = `
            <div class="anomaly-left">
                <span class="anomaly-title">${escapeHtml(item.description)}</span>
                <span class="anomaly-desc">${escapeHtml(item.reason)}</span>
            </div>
            <div class="anomaly-right">
                <span class="anomaly-val">${formatCurrency(item.amount)}</span>
                <span class="severity-pill ${severityClass}">${severityClass}</span>
            </div>
        `;
        container.appendChild(element);
    });
}

function renderCategoryChart(breakdown) {
    const ctx = document.getElementById('categoryChart').getContext('2d');

    const labels = breakdown.map(b => b.category);
    const data = breakdown.map(b => b.amount);

    // Clean old chart instance to prevent tooltips overlapping
    if (categoryChartInstance) {
        categoryChartInstance.destroy();
    }

    categoryChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: [
                    '#6366f1', // Indigo
                    '#a855f7', // Purple
                    '#ec4899', // Pink
                    '#10b981', // Teal
                    '#f59e0b', // Amber
                    '#3b82f6', // Blue
                    '#ef4444', // Red
                    '#84cc16', // Lime
                    '#14b8a6', // Turquoise
                    '#6b7280'  // Gray
                ],
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#9ca3af',
                        font: {
                            family: 'Plus Jakarta Sans',
                            size: 11
                        },
                        boxWidth: 12,
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const value = context.parsed;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((value / total) * 100).toFixed(1);
                            return ` ₹${value.toLocaleString('en-IN')} (${percentage}%)`;
                        }
                    }
                }
            },
            cutout: '65%'
        }
    });
}

/* ==========================================================================
   Ledger List Renderer
   ========================================================================== */
function renderTransactionsTable(filterText = "") {
    const tbody = document.getElementById('transactions-table-body');
    tbody.innerHTML = "";

    const filtered = appState.transactions.filter(t => {
        if (!filterText) return true;
        const text = filterText.toLowerCase();
        return t.description.toLowerCase().includes(text) ||
            t.category.toLowerCase().includes(text) ||
            t.mode.toLowerCase().includes(text);
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="table-empty">No matching transactions found.</td></tr>`;
        return;
    }

    filtered.forEach(tx => {
        const row = document.createElement('tr');

        const amountClass = tx.type === 'credit' ? 'tx-type-credit' : 'tx-type-debit';
        const amountPrefix = tx.type === 'credit' ? '+' : '-';

        row.innerHTML = `
            <td>${escapeHtml(tx.date)}</td>
            <td style="font-weight: 500;">${escapeHtml(tx.description)}</td>
            <td><span class="cat-pill">${escapeHtml(tx.category)}</span></td>
            <td>${escapeHtml(tx.mode)}</td>
            <td class="text-right ${amountClass}">${amountPrefix} ₹${tx.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        `;
        tbody.appendChild(row);
    });
}

function initFilters() {
    const searchInput = document.getElementById('tx-search');
    searchInput.addEventListener('input', (e) => {
        renderTransactionsTable(e.target.value);
    });
}

/* ==========================================================================
   Chatbot Interface
   ========================================================================== */
function initChat() {
    const chatWidget = document.getElementById('chat-widget');
    const chatToggle = document.getElementById('chat-toggle');
    const closeIcon = chatToggle.querySelector('.close-icon');
    const chatIcon = chatToggle.querySelector('.chat-icon');
    const chatInput = document.getElementById('chat-input');
    const chatSend = document.getElementById('chat-send');

    chatToggle.addEventListener('click', () => {
        chatWidget.classList.toggle('collapsed');
        closeIcon.classList.toggle('hide');
        chatIcon.classList.toggle('hide');

        // Hide unread badge
        document.getElementById('chat-unread-badge').classList.add('hide');

        if (!chatWidget.classList.contains('collapsed')) {
            chatInput.focus();
        }
    });

    chatSend.addEventListener('click', () => {
        submitChatMessage();
    });

    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            submitChatMessage();
        }
    });
}

function showChatAlert() {
    // Enable inputs once statements are uploaded
    document.getElementById('chat-input').removeAttribute('disabled');
    document.getElementById('chat-send').removeAttribute('disabled');

    const badge = document.getElementById('chat-unread-badge');
    badge.classList.remove('hide');
}

async function submitChatMessage() {
    const chatInput = document.getElementById('chat-input');
    const text = chatInput.value.trim();
    if (!text) return;

    // Clear input
    chatInput.value = "";

    // Render user message
    renderChatMessage(text, 'user-msg');

    // Render typing placeholder
    const typingId = renderChatTyping();

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Session-ID': appState.sessionId
            },
            body: JSON.stringify({ query: text })
        });

        if (!response.ok) {
            throw new Error("Chat bot issue.");
        }

        const data = await response.json();
        removeChatTyping(typingId);

        renderChatMessage(data.response, 'bot-msg');

    } catch (error) {
        removeChatTyping(typingId);
        renderChatMessage("Sorry, I encountered an issue querying the transactions list. Please try again.", 'bot-msg');
    }
}

function askQuickQuestion(questionText) {
    const chatInput = document.getElementById('chat-input');
    chatInput.value = questionText;
    submitChatMessage();
}

function renderChatMessage(text, className) {
    const container = document.getElementById('chat-messages-container');
    const bubble = document.createElement('div');
    bubble.className = `chat-message ${className}`;
    bubble.innerText = text;

    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
}

function renderChatTyping() {
    const container = document.getElementById('chat-messages-container');
    const bubble = document.createElement('div');
    const typingId = 'typing-' + Date.now();

    bubble.id = typingId;
    bubble.className = "chat-message bot-msg typing-msg";
    bubble.innerHTML = `<span style="opacity: 0.5;">SmartSpend AI is typing...</span>`;

    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
    return typingId;
}

function removeChatTyping(typingId) {
    const element = document.getElementById(typingId);
    if (element) {
        element.remove();
    }
}

/* ==========================================================================
   Helper Utilities
   ========================================================================== */
function formatCurrency(val) {
    return '₹' + parseFloat(val).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function escapeHtml(string) {
    const matchHtmlRegExp = /["'&<>]/;
    const str = '' + string;
    const match = matchHtmlRegExp.exec(str);

    if (!match) {
        return str;
    }

    let escape;
    let html = '';
    let index = 0;
    let lastIndex = 0;

    for (index = match.index; index < str.length; index++) {
        switch (str.charCodeAt(index)) {
            case 34: // "
                escape = '&quot;';
                break;
            case 38: // &
                escape = '&amp;';
                break;
            case 39: // '
                escape = '&#39;';
                break;
            case 60: // <
                escape = '&lt;';
                break;
            case 62: // >
                escape = '&gt;';
                break;
            default:
                continue;
        }

        if (lastIndex !== index) {
            html += str.substring(lastIndex, index);
        }

        lastIndex = index + 1;
        html += escape;
    }

    return lastIndex !== index
        ? html + str.substring(lastIndex, index)
        : html;
}
