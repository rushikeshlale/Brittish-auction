import React from 'react';

export default function Navbar({ onOpenCreate, onGoHome, currentView }) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={onGoHome}>
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <i className="fa-solid fa-gavel text-lg"></i>
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-lg text-slate-900 tracking-tight">GoComet</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                British Auction RFQ
              </span>
            </div>
            <p className="text-xs text-slate-500">Reverse Auction Procurement Engine</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {currentView !== 'list' && (
            <button
              onClick={onGoHome}
              className="text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <i className="fa-solid fa-arrow-left mr-1.5"></i> All Auctions
            </button>
          )}

          <button
            onClick={onOpenCreate}
            className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium rounded-lg shadow-sm transition-all"
          >
            <i className="fa-solid fa-plus text-xs"></i>
            <span>Create British RFQ</span>
          </button>
        </div>
      </div>
    </header>
  );
}
