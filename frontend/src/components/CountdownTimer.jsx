import React, { useState, useEffect } from 'react';

export default function CountdownTimer({ targetIso, forcedCloseIso, triggerWindowMinutes, onExpire }) {
  const [timeLeft, setTimeLeft] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    function calculate() {
      const target = new Date(targetIso).getTime();
      const now = new Date().getTime();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft('00:00:00');
        setIsFinished(true);
        if (onExpire) onExpire();
        return;
      }

      setIsFinished(false);

      // Check if inside trigger window
      const minutesRemaining = diff / (1000 * 60);
      setIsUrgent(minutesRemaining <= (triggerWindowMinutes || 10));

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      const formatted = [
        hours.toString().padStart(2, '0'),
        mins.toString().padStart(2, '0'),
        secs.toString().padStart(2, '0')
      ].join(':');

      setTimeLeft(formatted);
    }

    calculate();
    const timer = setInterval(calculate, 1000);
    return () => clearInterval(timer);
  }, [targetIso, triggerWindowMinutes]);

  if (isFinished) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300">
        <i className="fa-solid fa-lock mr-1.5 text-slate-500"></i> Bidding Closed
      </span>
    );
  }

  return (
    <div className={`inline-flex items-center px-3 py-1 rounded-md text-xs font-mono font-bold border transition-colors ${
      isUrgent
        ? 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse'
        : 'bg-emerald-50 text-emerald-700 border-emerald-300'
    }`}>
      <i className={`fa-regular fa-clock mr-1.5 ${isUrgent ? 'text-rose-600' : 'text-emerald-600'}`}></i>
      <span>{timeLeft}</span>
      {isUrgent && (
        <span className="ml-1.5 text-[10px] font-sans uppercase font-bold text-rose-600 bg-rose-100 px-1.5 py-0.2 rounded">
          Trigger Window Active
        </span>
      )}
    </div>
  );
}
