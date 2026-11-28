import React, { useState } from 'react';
import CountdownTimer from './CountdownTimer';

export default function AuctionDetail({ rfq, onBack, onOpenSubmitQuote, onRefresh }) {
  const [activeTab, setActiveTab] = useState('bids'); // 'bids' or 'activity'

  const formatDateTime = (iso) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <span className="w-2 h-2 mr-1.5 rounded-full bg-emerald-500 animate-ping"></span>
            Auction Active
          </span>
        );
      case 'FORCE_CLOSED':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <i className="fa-solid fa-ban text-xs mr-1.5"></i> Force Closed
          </span>
        );
      case 'CLOSED':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300">
            <i className="fa-solid fa-check text-xs mr-1.5"></i> Auction Closed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            Upcoming
          </span>
        );
    }
  };

  const getRankBadge = (rank) => {
    if (rank === 'L1') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-extrabold bg-emerald-500 text-white shadow-sm shadow-emerald-500/20">
          <i className="fa-solid fa-trophy mr-1 text-[11px]"></i> L1 Lowest
        </span>
      );
    }
    if (rank === 'L2') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
          L2
        </span>
      );
    }
    if (rank === 'L3') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
          L3
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">
        {rank || '-'}
      </span>
    );
  };

  const getTriggerDescription = (type) => {
    switch (type) {
      case 'BID_RECEIVED':
        return 'Any bid submitted in the trigger window extends the auction.';
      case 'ANY_RANK_CHANGE':
        return 'Any change in supplier ranking (underbidding) in the trigger window extends the auction.';
      case 'L1_RANK_CHANGE':
        return 'Auction extends only when a supplier beats the lowest bidder (L1) in the trigger window.';
      default:
        return type;
    }
  };

  return (
    <div className="space-y-6">
      {/* Back button and page title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBack}
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-sm"
          >
            <i className="fa-solid fa-arrow-left"></i>
          </button>
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-xl font-bold text-slate-900">{rfq.reference_id}</h1>
              {getStatusBadge(rfq.status)}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">{rfq.title}</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={onRefresh}
            title="Refresh details"
            className="p-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 transition-colors shadow-sm"
          >
            <i className="fa-solid fa-arrows-rotate text-sm"></i>
          </button>

          {rfq.status === 'ACTIVE' && (
            <button
              onClick={() => onOpenSubmitQuote(rfq)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-sm font-semibold rounded-lg shadow-sm shadow-emerald-600/20 transition-all"
            >
              <i className="fa-solid fa-hand-holding-dollar"></i>
              <span>Submit Carrier Quote</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid: Auction Status Card & British Auction Configuration Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Current Standing Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Current Winning Bid (L1)
          </div>
          {rfq.current_lowest_bid ? (
            <div>
              <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
                ${rfq.current_lowest_bid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-slate-500 mt-1 flex items-center space-x-1.5">
                <i className="fa-solid fa-shield-halved text-emerald-600"></i>
                <span>Held by: <strong className="text-slate-700">{rfq.lowest_bidder_name}</strong></span>
              </div>
            </div>
          ) : (
            <div className="py-2 text-sm text-slate-400 italic">No quotes submitted yet</div>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Total Quotes: <strong className="text-slate-800">{rfq.quotes?.length || 0}</strong></span>
            <span>Extensions: <strong className="text-amber-600">+{rfq.extensions_count || 0}</strong></span>
          </div>
        </div>

        {/* Closing Timers Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Auction Timeline & Clock
          </div>

          <div>
            <div className="text-xs text-slate-500 mb-1">Time Remaining:</div>
            {rfq.status === 'ACTIVE' ? (
              <CountdownTimer
                targetIso={rfq.bid_close_time}
                forcedCloseIso={rfq.forced_bid_close_time}
                triggerWindowMinutes={rfq.trigger_window_minutes}
              />
            ) : (
              <span className="text-sm font-semibold text-slate-600">Auction has ended</span>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Bid Close Time:</span>
              <span className="font-semibold text-slate-800">{formatDateTime(rfq.bid_close_time)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Forced Close Limit:</span>
              <span className="font-semibold text-purple-700">{formatDateTime(rfq.forced_bid_close_time)}</span>
            </div>
          </div>
        </div>

        {/* British Auction Config Card */}
        <div className="bg-blue-50/50 p-5 rounded-xl border border-blue-200/80 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-900">
              British Auction Rules
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
              Config
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center bg-white/80 p-2 rounded-lg border border-blue-100">
              <span className="text-slate-600">Trigger Window (X):</span>
              <span className="font-bold text-slate-900">{rfq.trigger_window_minutes} Minutes before close</span>
            </div>
            <div className="flex justify-between items-center bg-white/80 p-2 rounded-lg border border-blue-100">
              <span className="text-slate-600">Extension Duration (Y):</span>
              <span className="font-bold text-slate-900">+{rfq.extension_duration_minutes} Extra Minutes</span>
            </div>
            <div className="bg-white/80 p-2 rounded-lg border border-blue-100">
              <div className="text-slate-600 font-medium mb-0.5">Trigger Condition:</div>
              <div className="font-bold text-blue-700">{rfq.trigger_type}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{getTriggerDescription(rfq.trigger_type)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs: Supplier Bids vs Activity Audit Log */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-200 px-6 pt-3 space-x-6">
          <button
            onClick={() => setActiveTab('bids')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 ${
              activeTab === 'bids'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <i className="fa-solid fa-list-ol"></i>
            <span>All Supplier Bids ({rfq.quotes?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('activity')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 ${
              activeTab === 'activity'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <i className="fa-solid fa-clock-rotate-left"></i>
            <span>Activity & Extension Log ({rfq.activity_logs?.length || 0})</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === 'bids' ? (
            rfq.quotes?.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <i className="fa-solid fa-file-invoice-dollar text-3xl mb-2 text-slate-300"></i>
                <p className="text-sm font-medium">No quotes submitted yet for this RFQ.</p>
                {rfq.status === 'ACTIVE' && (
                  <button
                    onClick={() => onOpenSubmitQuote(rfq)}
                    className="mt-3 text-xs text-blue-600 font-semibold hover:underline"
                  >
                    Be the first supplier to submit a quote
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Carrier Name</th>
                      <th className="py-3 px-4 text-right">Freight Charges</th>
                      <th className="py-3 px-4 text-right">Origin Charges</th>
                      <th className="py-3 px-4 text-right">Dest. Charges</th>
                      <th className="py-3 px-4 text-right">Total Quote</th>
                      <th className="py-3 px-4">Transit Time</th>
                      <th className="py-3 px-4">Validity</th>
                      <th className="py-3 px-4">Submitted At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rfq.quotes.map((quote) => (
                      <tr key={quote.id} className={quote.rank === 'L1' ? 'bg-emerald-50/40' : 'hover:bg-slate-50'}>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getRankBadge(quote.rank)}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {quote.carrier_name}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                          ${quote.freight_charges.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                          ${quote.origin_charges.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                          ${quote.destination_charges.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 text-base">
                          ${quote.total_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-medium">
                          {quote.transit_time}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 text-xs">
                          {quote.quote_validity}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                          {formatDateTime(quote.submitted_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            /* Activity Log Tab */
            <div className="space-y-4">
              {rfq.activity_logs?.length === 0 ? (
                <p className="text-sm text-slate-400 italic">No activity recorded yet.</p>
              ) : (
                <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {rfq.activity_logs.map((log) => {
                    const isExtension = log.event_type === 'AUCTION_EXTENDED';
                    const isCreated = log.event_type === 'RFQ_CREATED';
                    const isBid = log.event_type === 'BID_SUBMITTED';

                    return (
                      <div key={log.id} className="relative">
                        {/* Timeline Icon */}
                        <div className={`absolute -left-[30px] top-1 w-6 h-6 rounded-full flex items-center justify-center text-[10px] text-white shadow-sm ${
                          isExtension
                            ? 'bg-amber-500 ring-4 ring-amber-100'
                            : isCreated
                            ? 'bg-blue-600 ring-4 ring-blue-100'
                            : 'bg-emerald-600 ring-4 ring-emerald-100'
                        }`}>
                          <i className={`fa-solid ${
                            isExtension ? 'fa-clock-rotate-left' : isCreated ? 'fa-plus' : 'fa-hand-holding-dollar'
                          }`}></i>
                        </div>

                        {/* Log Box */}
                        <div className={`p-4 rounded-xl border text-sm ${
                          isExtension
                            ? 'bg-amber-50/60 border-amber-200 text-amber-950'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}>
                          <div className="flex items-center justify-between mb-1">
                            <h4 className="font-bold text-slate-900 flex items-center space-x-2">
                              <span>{log.title}</span>
                              {isExtension && (
                                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-200 text-amber-900">
                                  Extension Triggered
                                </span>
                              )}
                            </h4>
                            <span className="text-xs text-slate-500">
                              {formatDateTime(log.created_at)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">{log.details}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
