import React from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { DollarSign, ArrowUpRight, ArrowDownRight, Coffee, PiggyBank, ShoppingBag, TrendingUp, AlertTriangle } from 'lucide-react';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function Dashboard({ analysis }) {
  if (!analysis) {
    return (
      <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>
        No statement analysis loaded. Please upload a statement first.
      </div>
    );
  }

  // Format Currency
  const formatCurrency = (val) => {
    return '₹' + parseFloat(val).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  // Setup Category Chart
  const categories = analysis.category_breakdown || [];
  const chartData = {
    labels: categories.map(c => c.category),
    datasets: [{
      data: categories.map(c => c.amount),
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
  };

  const chartOptions = {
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
          padding: 12
        }
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const value = context.parsed;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = ((value / total) * 100).toFixed(1);
            return ` ₹${value.toLocaleString('en-IN')} (${percentage}%)`;
          }
        }
      }
    },
    cutout: '65%'
  };

  return (
    <div className="tab-content">
      {/* Metrics Row */}
      <div className="metrics-grid">
        <div className="glass-card metric-card credit">
          <div className="metric-header">
            <span>Total Earnings</span>
            <div className="metric-icon credit">
              <ArrowUpRight size={18} />
            </div>
          </div>
          <h2 className="metric-value">{formatCurrency(analysis.total_credit)}</h2>
          <p className="metric-sub">Total credit inflows</p>
        </div>

        <div className="glass-card metric-card debit">
          <div className="metric-header">
            <span>Total Spend</span>
            <div className="metric-icon debit">
              <ArrowDownRight size={18} />
            </div>
          </div>
          <h2 className="metric-value">{formatCurrency(analysis.total_debit)}</h2>
          <p className="metric-sub">Total debit outflows</p>
        </div>

        <div className="glass-card metric-card savings">
          <div className="metric-header">
            <span>Net Savings</span>
            <div className="metric-icon savings">
              <PiggyBank size={18} />
            </div>
          </div>
          <h2 className="metric-value" style={{ color: analysis.net_savings >= 0 ? 'var(--color-credit)' : 'var(--color-debit)' }}>
            {formatCurrency(analysis.net_savings)}
          </h2>
          <p className="metric-sub">Savings rate: {analysis.savings_rate.toFixed(1)}%</p>
        </div>

        <div className="glass-card metric-card chai">
          <div className="metric-header">
            <span>Chai & Snacks (UPI)</span>
            <div className="metric-icon chai">
              <Coffee size={18} />
            </div>
          </div>
          <h2 className="metric-value">{formatCurrency(analysis.indian_insights.tapri_chai_total)}</h2>
          <p className="metric-sub">{analysis.indian_insights.tapri_chai_count} UPI payments &lt; ₹100</p>
        </div>
      </div>

      {/* Analysis Grid */}
      <div className="analysis-grid">
        {/* Left: Charts */}
        <div className="chart-column">
          <div className="glass-card chart-card">
            <h3>Category Breakdown</h3>
            <div className="chart-container">
              {categories.length > 0 ? (
                <Doughnut data={chartData} options={chartOptions} />
              ) : (
                <div style={{ color: '#6b7280' }}>No spend metrics available.</div>
              )}
            </div>
          </div>
        </div>

        {/* Right: AI Commentary & Anomalies */}
        <div className="insights-column">
          {/* Desi Parent Remarks */}
          <div className="glass-card insight-quote-card">
            <div className="parent-avatar-badge">
              <span className="avatar-emoji">👨🏽‍💼</span>
              <div className="badge-details">
                <h4>Financial Advisor AI</h4>
                <span>Financial Auditor</span>
              </div>
            </div>
            <blockquote className="parent-remark">
              "{analysis.indian_insights.witty_remark}"
            </blockquote>
            <div className="financial-tip-box">
              <strong>💡 Financial Tip:</strong> {analysis.indian_insights.financial_tip}
            </div>
          </div>

          {/* Anomaly list */}
          <div className="glass-card anomalies-card">
            <div className="card-header">
              <h3>Unusual Spending Anomalies</h3>
              <span className="anomaly-badge">{analysis.anomalies.length} Flagged</span>
            </div>
            <div className="anomalies-list">
              {analysis.anomalies.length === 0 ? (
                <div className="empty-list-placeholder">No anomalies detected by Llama 3.3. Excellent budget control!</div>
              ) : (
                analysis.anomalies.map((item, index) => {
                  const severityClass = (item.severity || 'info').toLowerCase();
                  return (
                    <div className="anomaly-item" key={index}>
                      <div className="anomaly-left">
                        <span className="anomaly-title">{item.description}</span>
                        <span className="anomaly-desc">{item.reason}</span>
                      </div>
                      <div className="anomaly-right">
                        <span className="anomaly-val">{formatCurrency(item.amount)}</span>
                        <span className={`severity-pill ${severityClass}`}>{severityClass}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Desi Specific Spends */}
      <div className="desi-grid">
        <div className="glass-card desi-card">
          <div className="desi-card-header">
            <span className="desi-emoji">🍔</span>
            <h4>Food Delivery Spend</h4>
          </div>
          <h3>{formatCurrency(analysis.indian_insights.food_delivery_total)}</h3>
          <p>Swiggy, Zomato, and other online dining orders.</p>
        </div>
        <div className="glass-card desi-card">
          <div className="desi-card-header">
            <span className="desi-emoji">⚡</span>
            <h4>Quick Commerce Spend</h4>
          </div>
          <h3>{formatCurrency(analysis.indian_insights.grocery_app_total)}</h3>
          <p>Zepto, Blinkit, and Instamart direct grocery needs.</p>
        </div>
        <div className="glass-card desi-card">
          <div className="desi-card-header">
            <span className="desi-emoji">📈</span>
            <h4>Investments & Savings</h4>
          </div>
          <h3>{formatCurrency(analysis.indian_insights.investment_total)}</h3>
          <p>Zerodha SIP, Groww transfers, Mutual Funds, and assets.</p>
        </div>
      </div>
    </div>
  );
}
