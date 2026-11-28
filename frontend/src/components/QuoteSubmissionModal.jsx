import React, { useState } from 'react';
import { submitQuote } from '../api';

export default function QuoteSubmissionModal({ isOpen, rfq, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    carrier_name: '',
    freight_charges: '',
    origin_charges: '',
    destination_charges: '',
    transit_time: '3-5 Days',
    quote_validity: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !rfq) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const freight = parseFloat(formData.freight_charges) || 0;
  const origin = parseFloat(formData.origin_charges) || 0;
  const destination = parseFloat(formData.destination_charges) || 0;
  const total = freight + origin + destination;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (total <= 0) {
      setError('Total charges must be greater than $0.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        carrier_name: formData.carrier_name.trim(),
        freight_charges: freight,
        origin_charges: origin,
        destination_charges: destination,
        transit_time: formData.transit_time.trim(),
        quote_validity: formData.quote_validity
      };

      await submitQuote(rfq.id, payload);
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to submit quote');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-900">Submit Quote as Carrier</h2>
            <p className="text-xs text-slate-500">RFQ: <strong className="text-slate-800">{rfq.reference_id}</strong></p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200/50 transition-colors"
          >
            <i className="fa-solid fa-xmark text-base"></i>
          </button>
        </div>

        {/* Current Benchmark Alert */}
        <div className="px-6 py-3 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between text-xs">
          <span className="text-slate-600">Current L1 Price to Beat:</span>
          <span className="font-bold text-blue-700 font-mono text-sm">
            {rfq.current_lowest_bid ? `$${rfq.current_lowest_bid.toFixed(2)}` : 'None (Be First)'}
          </span>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center space-x-2">
              <i className="fa-solid fa-triangle-exclamation"></i>
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Carrier / Forwarder Name *
            </label>
            <input
              type="text"
              name="carrier_name"
              required
              placeholder="e.g. Maersk, CMA CGM, Hapag-Lloyd"
              value={formData.carrier_name}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Freight ($) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="freight_charges"
                required
                placeholder="0.00"
                value={formData.freight_charges}
                onChange={handleChange}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Origin ($) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="origin_charges"
                required
                placeholder="0.00"
                value={formData.origin_charges}
                onChange={handleChange}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Dest ($) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="destination_charges"
                required
                placeholder="0.00"
                value={formData.destination_charges}
                onChange={handleChange}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Real-time calculated total */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Total Calculated Bid:</span>
            <span className="text-lg font-extrabold font-mono text-slate-900">
              ${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Transit Time *
              </label>
              <input
                type="text"
                name="transit_time"
                required
                placeholder="e.g. 3-4 Days"
                value={formData.transit_time}
                onChange={handleChange}
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Validity Date *
              </label>
              <input
                type="date"
                name="quote_validity"
                required
                value={formData.quote_validity}
                onChange={handleChange}
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-sm transition-all flex items-center space-x-1.5"
            >
              {loading && <i className="fa-solid fa-circle-notch fa-spin"></i>}
              <span>Submit & Place Bid</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
