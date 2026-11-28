import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import AuctionList from './components/AuctionList';
import AuctionDetail from './components/AuctionDetail';
import CreateRFQModal from './components/CreateRFQModal';
import QuoteSubmissionModal from './components/QuoteSubmissionModal';
import { fetchRFQs, fetchRFQDetails } from './api';

export default function App() {
  const [view, setView] = useState('list'); // 'list' | 'detail'
  const [selectedRfqId, setSelectedRfqId] = useState(null);
  const [rfqs, setRfqs] = useState([]);
  const [selectedRfq, setSelectedRfq] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isQuoteOpen, setIsQuoteOpen] = useState(false);
  const [activeRfqForQuote, setActiveRfqForQuote] = useState(null);

  // Toast banner for auction extensions
  const [toast, setToast] = useState(null);

  const loadRFQs = useCallback(async () => {
    try {
      const data = await fetchRFQs();
      setRfqs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSelectedRFQ = useCallback(async (id) => {
    if (!id) return;
    try {
      const data = await fetchRFQDetails(id);
      setSelectedRfq(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadRFQs();
  }, [loadRFQs]);

  // Polling for live auction updates
  useEffect(() => {
    const interval = setInterval(() => {
      loadRFQs();
      if (selectedRfqId) {
        loadSelectedRFQ(selectedRfqId);
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [selectedRfqId, loadRFQs, loadSelectedRFQ]);

  const handleSelectRFQ = (id) => {
    setSelectedRfqId(id);
    setSelectedRfq(null);
    loadSelectedRFQ(id);
    setView('detail');
  };

  const handleGoHome = () => {
    setSelectedRfqId(null);
    setSelectedRfq(null);
    setView('list');
    loadRFQs();
  };

  const handleOpenSubmitQuote = (rfq) => {
    setActiveRfqForQuote(rfq);
    setIsQuoteOpen(true);
  };

  const handleQuoteSuccess = () => {
    loadRFQs();
    if (selectedRfqId) {
      loadSelectedRFQ(selectedRfqId);
    }
    setToast('Quote submitted successfully! Dynamic British Auction rules evaluated.');
    setTimeout(() => setToast(null), 5000);
  };

  const handleCreateSuccess = () => {
    loadRFQs();
    setToast('British Auction RFQ created and published successfully!');
    setTimeout(() => setToast(null), 5000);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar
        onOpenCreate={() => setIsCreateOpen(true)}
        onGoHome={handleGoHome}
        currentView={view}
      />

      {/* Extension / Success Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in slide-in-from-bottom-5">
          <div className="bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center space-x-3 text-xs border border-slate-700">
            <i className="fa-solid fa-circle-check text-emerald-400 text-sm"></i>
            <span className="font-medium">{toast}</span>
            <button
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-white ml-2"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {view === 'list' ? (
          <AuctionList
            rfqs={rfqs}
            loading={loading}
            onSelectRFQ={handleSelectRFQ}
            onRefresh={loadRFQs}
          />
        ) : selectedRfq ? (
          <AuctionDetail
            rfq={selectedRfq}
            onBack={handleGoHome}
            onOpenSubmitQuote={handleOpenSubmitQuote}
            onRefresh={() => loadSelectedRFQ(selectedRfqId)}
          />
        ) : (
          <div className="py-20 text-center">
            <i className="fa-solid fa-circle-notch fa-spin text-3xl text-blue-600 mb-3"></i>
            <p className="text-sm text-slate-500 font-medium">Loading RFQ details...</p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <div>
            <strong>GoComet Intern Assignment</strong> — British Reverse Auction in RFQ System
          </div>
          <div>
            Built with <strong>FastAPI</strong> + <strong>React</strong> + <strong>PostgreSQL / SQLite</strong>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <CreateRFQModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      <QuoteSubmissionModal
        isOpen={isQuoteOpen}
        rfq={activeRfqForQuote}
        onClose={() => setIsQuoteOpen(false)}
        onSuccess={handleQuoteSuccess}
      />
    </div>
  );
}
