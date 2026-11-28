import React, { useState } from 'react';
import CountdownTimer from './CountdownTimer';

export default function AuctionList({ rfqs, loading, onSelectRFQ, onRefresh }) {
  const [filter, setFilter] = useState('ALL');

  const filteredRfqs = rfqs.filter(r => {
    if (filter === 'ALL') return true;
    return r.status.toUpperCase() === filter;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-emerald-500 animate-ping"></span>
            Active
          </span>
        );
      case 'FORCE_CLOSED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <i className="fa-solid fa-ban text-[10px] mr-1"></i> Force Closed
          </span>
        );
      case 'CLOSED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300">
            <i className="fa-solid fa-check text-[10px] mr-1"></i> Closed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            Upcoming
          </span>
        );
    }
  };

  const formatDateTime = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">British Auction RFQs</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time reverse auctions with dynamic anti-sniping extension triggers.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {/* Filter Pills */}
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-medium">
            {['ALL', 'ACTIVE', 'CLOSED'].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  filter === tab
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <button
            onClick={onRefresh}
            title="Refresh auctions"
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
          >
            <i className={`fa-solid fa-arrows-rotate text-sm ${loading ? 'animate-spin' : ''}`}></i>
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading && rfqs.length === 0 ? (
          <div className="py-20 text-center">
            <i className="fa-solid fa-circle-notch fa-spin text-3xl text-blue-600 mb-3"></i>
            <p className="text-sm text-slate-500 font-medium">Loading live British Auctions...</p>
          </div>
        ) : filteredRfqs.length === 0 ? (
          <div className="py-20 text-center">
            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
              <i className="fa-solid fa-box-open text-xl"></i>
            </div>
            <h3 className="text-base font-semibold text-slate-800">No auctions found</h3>
            <p className="text-sm text-slate-500 mt-1">Try changing the status filter or create a new British RFQ.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">RFQ ID & Route</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Current Lowest Bid (L1)</th>
                  <th className="py-3.5 px-4">Bid Close Time</th>
                  <th className="py-3.5 px-4">Forced Close Time</th>
                  <th className="py-3.5 px-4 text-center">Extensions</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRfqs.map((rfq) => (
                  <tr
                    key={rfq.id}
                    onClick={() => onSelectRFQ(rfq.id)}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                  >
                    <td className="py-4 px-4 sm:px-6">
                      <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors flex items-center space-x-2">
                        <span>{rfq.reference_id}</span>
                        {rfq.status === 'ACTIVE' && (
                          <CountdownTimer
                            targetIso={rfq.bid_close_time}
                            forcedCloseIso={rfq.forced_bid_close_time}
                            triggerWindowMinutes={rfq.trigger_window_minutes}
                          />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 max-w-sm truncate">
                        {rfq.title}
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      {getStatusBadge(rfq.status)}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      {rfq.current_lowest_bid ? (
                        <div>
                          <div className="font-bold text-slate-900 text-base">
                            ${rfq.current_lowest_bid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-xs text-slate-500">
                            By <span className="font-medium text-slate-700">{rfq.lowest_bidder_name}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No bids yet</span>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {formatDateTime(rfq.bid_close_time)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Window: last {rfq.trigger_window_minutes}m (+{rfq.extension_duration_minutes}m)
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-700 flex items-center space-x-1.5">
                        <i className="fa-solid fa-lock text-slate-400 text-xs"></i>
                        <span>{formatDateTime(rfq.forced_bid_close_time)}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Hard Ceiling Deadline
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap text-center">
                      {rfq.extensions_count > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <i className="fa-solid fa-clock-rotate-left mr-1 text-[10px]"></i>
                          +{rfq.extensions_count} {rfq.extensions_count === 1 ? 'time' : 'times'}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRFQ(rfq.id);
                        }}
                        className="inline-flex items-center text-xs font-semibold text-blue-600 group-hover:text-blue-700 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 group-hover:bg-blue-100 transition-colors"
                      >
                        <span>View Details</span>
                        <i className="fa-solid fa-chevron-right ml-1.5 text-[10px]"></i>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
