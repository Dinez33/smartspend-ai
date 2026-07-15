import React, { useState } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

export default function TransactionsTable({ transactions }) {
  const [filterText, setFilterText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  if (!transactions || transactions.length === 0) {
    return (
      <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>
        No transactions available. Please upload a statement first.
      </div>
    );
  }

  // Filter Transactions
  const filteredTransactions = transactions.filter(tx => {
    const text = filterText.toLowerCase();
    return (
      tx.description.toLowerCase().includes(text) ||
      tx.category.toLowerCase().includes(text) ||
      tx.mode.toLowerCase().includes(text) ||
      tx.date.includes(text)
    );
  });

  // Pagination calculations
  const totalItems = filteredTransactions.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredTransactions.slice(indexOfFirstItem, indexOfLastItem);

  // Force page adjustment if filters shrink list size
  const handlePageChange = (pageNum) => {
    if (pageNum >= 1 && pageNum <= totalPages) {
      setCurrentPage(pageNum);
    }
  };

  const handleFilterChange = (e) => {
    setFilterText(e.target.value);
    setCurrentPage(1); // Reset to first page
  };

  return (
    <div className="glass-card table-card tab-content">
      <div className="table-header-filters">
        <h3>Statement Transactions ({totalItems})</h3>
        <div className="search-box" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: '10px', color: '#6b7280' }} />
          <input
            type="text"
            value={filterText}
            onChange={handleFilterChange}
            placeholder="Search description, category..."
            style={{ paddingLeft: '2.2rem' }}
          />
        </div>
      </div>

      <div className="table-wrapper">
        <table className="tx-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th>Mode</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {currentItems.length === 0 ? (
              <tr>
                <td colSpan="5" className="table-empty">
                  No transactions match your search filter.
                </td>
              </tr>
            ) : (
              currentItems.map((tx, idx) => {
                const amountClass = tx.type === 'credit' ? 'tx-type-credit' : 'tx-type-debit';
                const amountPrefix = tx.type === 'credit' ? '+' : '-';
                return (
                  <tr key={idx}>
                    <td>{tx.date}</td>
                    <td style={{ fontWeight: 500 }}>{tx.description}</td>
                    <td>
                      <span className="cat-pill">{tx.category}</span>
                    </td>
                    <td>{tx.mode}</td>
                    <td className={`text-right ${amountClass}`}>
                      {amountPrefix} ₹{parseFloat(tx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', padding: '0 0.5rem' }}>
          <span style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
            Showing {indexOfFirstItem + 1} - {Math.min(indexOfLastItem, totalItems)} of {totalItems} transactions
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              className="btn"
              disabled={currentPage === 1}
              onClick={() => handlePageChange(currentPage - 1)}
              style={{
                padding: '0.4rem 0.8rem',
                fontSize: '0.8rem',
                opacity: currentPage === 1 ? 0.3 : 1,
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--glass-border)'
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: '0.85rem', color: '#e5e7eb' }}>
              Page {currentPage} of {totalPages}
            </span>
            <button
              className="btn"
              disabled={currentPage === totalPages}
              onClick={() => handlePageChange(currentPage + 1)}
              style={{
                padding: '0.4rem 0.8rem',
                fontSize: '0.8rem',
                opacity: currentPage === totalPages ? 0.3 : 1,
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--glass-border)'
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
