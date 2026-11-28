import React, { useState } from 'react';
import { createRFQ } from '../api';

export default function CreateRFQModal({ isOpen, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    reference_id: '',
    title: '',
    bid_start_time: new Date(Date.now()).toISOString().slice(0, 16),
    bid_close_time: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
    forced_bid_close_time: new Date(Date.now() + 180 * 60 * 1000).toISOString().slice(0, 16),
    pickup_service_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    trigger_window_minutes: 10,
    extension_duration_minutes: 5,
    trigger_type: 'L1_RANK_CHANGE'
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Frontend Validation
    const start = new Date(formData.bid_start_time);
    const close = new Date(formData.bid_close_time);
    const forced = new Date(formData.forced_bid_close_time);

    if (close <= start) {
      setError('Bid Close Time must be strictly after Bid Start Time.');
      return;
    }

    if (forced <= close) {
      setError('Rule 7: Forced Bid Close Time must always be greater than Bid Close Time.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...formData,
        bid_start_time: new Date(formData.bid_start_time).toISOString(),
        bid_close_time: new Date(formData.bid_close_time).toISOString(),
        forced_bid_close_time: new Date(formData.forced_bid_close_time).toISOString(),
        trigger_window_minutes: parseInt(formData.trigger_window_minutes, 10),
        extension_duration_minutes: parseInt(formData.extension_duration_minutes, 10),
      };
      await createRFQ(payload);
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create RFQ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-in fade-in zoom-in-95">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Create British Auction RFQ</h2>
            <p className="text-xs text-slate-500">Configure logistics procurement reverse auction</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200/50 transition-colors"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center space-x-2">
              <i className="fa-solid fa-triangle-exclamation"></i>
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                RFQ Reference ID *
              </label>
              <input
                type="text"
                name="reference_id"
                required
                placeholder="e.g. RFQ-2026-CHN-USA"
                value={formData.reference_id}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Pickup / Service Date *
              </label>
              <input
                type="date"
                name="pickup_service_date"
                required
                value={formData.pickup_service_date}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Cargo / Route Description *
            </label>
            <input
              type="text"
              name="title"
              required
              placeholder="e.g. 5x 40ft High Cube Containers - Nhava Sheva to Jebel Ali"
              value={formData.title}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Timeline & Deadlines */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
              <i className="fa-regular fa-calendar-check text-blue-600"></i>
              <span>Bidding Timeline</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Start Date & Time *
                </label>
                <input
                  type="datetime-local"
                  name="bid_start_time"
                  required
                  value={formData.bid_start_time}
                  onChange={handleChange}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Bid Close Time *
                </label>
                <input
                  type="datetime-local"
                  name="bid_close_time"
                  required
                  value={formData.bid_close_time}
                  onChange={handleChange}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-purple-700 mb-1">
                  Forced Close Time * (Rule 7)
                </label>
                <input
                  type="datetime-local"
                  name="forced_bid_close_time"
                  required
                  value={formData.forced_bid_close_time}
                  onChange={handleChange}
                  className="w-full px-2.5 py-1.5 text-xs border border-purple-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:outline-none bg-purple-50/50"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              * Note: The auction can automatically extend when bids arrive, but will NEVER extend past the Forced Close Time.
            </p>
          </div>

          {/* British Auction Config */}
          <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center space-x-1.5">
              <i className="fa-solid fa-sliders text-blue-600"></i>
              <span>British Auction Extension Rules</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Trigger Window (X Minutes)
                </label>
                <input
                  type="number"
                  name="trigger_window_minutes"
                  min="1"
                  max="120"
                  required
                  value={formData.trigger_window_minutes}
                  onChange={handleChange}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-500">Monitor activity in last X mins</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Extension Duration (Y Minutes)
                </label>
                <input
                  type="number"
                  name="extension_duration_minutes"
                  min="1"
                  max="120"
                  required
                  value={formData.extension_duration_minutes}
                  onChange={handleChange}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-500">Add Y extra mins when triggered</span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Extension Trigger Condition
              </label>
              <select
                name="trigger_type"
                value={formData.trigger_type}
                onChange={handleChange}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white font-medium"
              >
                <option value="BID_RECEIVED">
                  a) Bid Received in Last X Minutes (Any new quote extends)
                </option>
                <option value="ANY_RANK_CHANGE">
                  b) Any Supplier Rank Change in Last X Minutes (Any underbidding extends)
                </option>
                <option value="L1_RANK_CHANGE">
                  c) Lowest Bidder (L1) Rank Change in Last X Minutes (Only new lowest price extends)
                </option>
              </select>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-lg text-sm font-semibold shadow-sm transition-all flex items-center space-x-2"
            >
              {loading && <i className="fa-solid fa-circle-notch fa-spin text-xs"></i>}
              <span>Publish RFQ</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
