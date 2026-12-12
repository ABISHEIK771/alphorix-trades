import React from 'react';
import { motion } from 'motion/react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteStudentJournalEntry,
  saveStudentJournalEntry,
} from '../services/academyService';
import type {
  JournalCurrency,
  JournalDirection,
  JournalOutcome,
  TradingJournalEntry,
} from '../types/academy';
import { downloadTextFile } from '../utils/formatters';

interface TradingJournalPanelProps {
  userId: string;
  entries: TradingJournalEntry[];
  loading?: boolean;
  onReload: () => Promise<void>;
}

const SYMBOL_PRESETS = [
  'XAUUSD',
  'NIFTY 50',
  'BANKNIFTY',
  'EURUSD',
  'NAS100',
  'BTCUSD',
];

const SESSION_OPTIONS = [
  'London Open',
  'NY AM',
  'NY PM',
  'Asian',
  'Indian NSE',
  'Crypto 24h',
];

const SETUP_OPTIONS = [
  'Liquidity Sweep + FVG',
  'Order Block Rejection',
  'Market Structure Shift (MSS)',
  'Silver Bullet Window',
  'Breaker Block Continuation',
  'Killzone Expansion',
  'Backtest / Paper Study',
];

const EMOTION_OPTIONS = [
  'Disciplined',
  'Calm',
  'Focused',
  'Confident',
  'Rushed',
  'FOMO',
];

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatSignedR(r: number): string {
  const rounded = Math.round(r * 100) / 100;
  if (rounded > 0) return `+${rounded}R`;
  if (rounded < 0) return `${rounded}R`;
  return '0R';
}

function formatSignedPnl(amount: number, currency: JournalCurrency): string {
  const sym = currency === 'INR' ? '₹' : '$';
  const abs = Math.abs(Math.round(amount * 100) / 100);
  const formatted =
    currency === 'INR'
      ? abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })
      : abs.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (amount > 0) return `+${sym}${formatted}`;
  if (amount < 0) return `-${sym}${formatted}`;
  return `${sym}${formatted}`;
}

export const TradingJournalPanel: React.FC<TradingJournalPanelProps> = ({
  userId,
  entries,
  loading = false,
  onReload,
}) => {
  const todayIso = React.useMemo(() => getTodayIso(), []);
  const initialDate = React.useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = React.useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = React.useState(todayIso);

  // Ledger filtering
  const [listScope, setListScope] = React.useState<'day' | 'month'>('day');
  const [outcomeFilter, setOutcomeFilter] = React.useState<'All' | JournalOutcome>('All');
  const [searchTerm, setSearchTerm] = React.useState('');

  // Form state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [tradeDate, setTradeDate] = React.useState(todayIso);
  const [symbol, setSymbol] = React.useState('XAUUSD');
  const [session, setSession] = React.useState('NY AM');
  const [direction, setDirection] = React.useState<JournalDirection>('Long');
  const [setupConcept, setSetupConcept] = React.useState('Liquidity Sweep + FVG');
  const [outcome, setOutcome] = React.useState<JournalOutcome>('Win');
  const [rMultiple, setRMultiple] = React.useState('2.0');
  const [pnlAmount, setPnlAmount] = React.useState('0');
  const [currency, setCurrency] = React.useState<JournalCurrency>('INR');
  const [showLevels, setShowLevels] = React.useState(false);
  const [entryPrice, setEntryPrice] = React.useState('');
  const [stopLoss, setStopLoss] = React.useState('');
  const [takeProfit, setTakeProfit] = React.useState('');
  const [followedRules, setFollowedRules] = React.useState(true);
  const [emotion, setEmotion] = React.useState('Disciplined');
  const [notes, setNotes] = React.useState('');

  const [saving, setSaving] = React.useState(false);
  const [busyDeleteId, setBusyDeleteId] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState('');
  const [formError, setFormError] = React.useState('');

  const formRef = React.useRef<HTMLFormElement | null>(null);

  const monthPrefix = React.useMemo(
    () => `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`,
    [viewYear, viewMonth]
  );

  const monthLabel = React.useMemo(
    () =>
      new Date(viewYear, viewMonth, 1).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth]
  );

  const entriesByDate = React.useMemo(() => {
    const map = new Map<string, TradingJournalEntry[]>();
    for (const entry of entries) {
      const existing = map.get(entry.tradeDate);
      if (existing) {
        existing.push(entry);
      } else {
        map.set(entry.tradeDate, [entry]);
      }
    }
    return map;
  }, [entries]);

  const monthEntries = React.useMemo(
    () => entries.filter((e) => e.tradeDate.startsWith(monthPrefix)),
    [entries, monthPrefix]
  );

  const selectedDayEntries = React.useMemo(
    () => entriesByDate.get(selectedDate) || [],
    [entriesByDate, selectedDate]
  );

  // Monthly statistics
  const monthStats = React.useMemo(() => {
    let netR = 0;
    let netInr = 0;
    let netUsd = 0;
    let wins = 0;
    let losses = 0;
    let breakevens = 0;
    let studies = 0;
    let disciplinedCount = 0;

    for (const e of monthEntries) {
      netR += Number(e.rMultiple) || 0;
      if (e.currency === 'USD') {
        netUsd += Number(e.pnlAmount) || 0;
      } else {
        netInr += Number(e.pnlAmount) || 0;
      }
      if (e.outcome === 'Win') wins += 1;
      else if (e.outcome === 'Loss') losses += 1;
      else if (e.outcome === 'Breakeven') breakevens += 1;
      else studies += 1;
      if (e.followedRules) disciplinedCount += 1;
    }

    const decidedTrades = wins + losses;
    const winRate = decidedTrades > 0 ? Math.round((wins / decidedTrades) * 100) : 0;
    const ruleRate =
      monthEntries.length > 0
        ? Math.round((disciplinedCount / monthEntries.length) * 100)
        : 0;

    return {
      total: monthEntries.length,
      netR,
      netInr,
      netUsd,
      wins,
      losses,
      breakevens,
      studies,
      winRate,
      ruleRate,
    };
  }, [monthEntries]);

  // Calendar grid (Monday-start 42-slot matrix trimmed to 5 or 6 weeks cleanly)
  const calendarWeeks = React.useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert JS getDay (0 Sun..6 Sat) to Monday-first index (0 Mon..6 Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: Array<{
      iso: string | null;
      dayNum: number | null;
      dayEntries: TradingJournalEntry[];
      netR: number;
      netInr: number;
      netUsd: number;
    }> = [];

    for (let i = 0; i < totalCells; i += 1) {
      const dayNum = i - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        cells.push({
          iso: null,
          dayNum: null,
          dayEntries: [],
          netR: 0,
          netInr: 0,
          netUsd: 0,
        });
      } else {
        const iso = toIsoDate(viewYear, viewMonth, dayNum);
        const dayEntries = entriesByDate.get(iso) || [];
        let netR = 0;
        let netInr = 0;
        let netUsd = 0;
        for (const item of dayEntries) {
          netR += Number(item.rMultiple) || 0;
          if (item.currency === 'USD') netUsd += Number(item.pnlAmount) || 0;
          else netInr += Number(item.pnlAmount) || 0;
        }
        cells.push({ iso, dayNum, dayEntries, netR, netInr, netUsd });
      }
    }

    const weeks: Array<{
      weekIndex: number;
      cells: typeof cells;
      tradeCount: number;
      netR: number;
    }> = [];

    for (let w = 0; w < cells.length; w += 7) {
      const slice = cells.slice(w, w + 7);
      let tradeCount = 0;
      let netR = 0;
      for (const c of slice) {
        tradeCount += c.dayEntries.length;
        netR += c.netR;
      }
      weeks.push({
        weekIndex: w / 7 + 1,
        cells: slice,
        tradeCount,
        netR,
      });
    }

    return weeks;
  }, [viewYear, viewMonth, entriesByDate]);

  const displayedEntries = React.useMemo(() => {
    const base = listScope === 'day' ? selectedDayEntries : monthEntries;
    const q = searchTerm.trim().toLowerCase();
    return base.filter((e) => {
      if (outcomeFilter !== 'All' && e.outcome !== outcomeFilter) return false;
      if (!q) return true;
      return (
        e.symbol.toLowerCase().includes(q) ||
        e.setupConcept.toLowerCase().includes(q) ||
        e.session.toLowerCase().includes(q) ||
        e.notes.toLowerCase().includes(q)
      );
    });
  }, [listScope, selectedDayEntries, monthEntries, outcomeFilter, searchTerm]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    const iso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
    setSelectedDate(iso);
    if (!editingId) setTradeDate(iso);
  };

  const handleSelectCalendarDate = (iso: string) => {
    setSelectedDate(iso);
    if (!editingId) {
      setTradeDate(iso);
    }
    setListScope('day');
  };

  const resetForm = (targetDate = selectedDate) => {
    setEditingId(null);
    setTradeDate(targetDate);
    setSymbol('XAUUSD');
    setSession('NY AM');
    setDirection('Long');
    setSetupConcept('Liquidity Sweep + FVG');
    setOutcome('Win');
    setRMultiple('2.0');
    setPnlAmount('0');
    setEntryPrice('');
    setStopLoss('');
    setTakeProfit('');
    setFollowedRules(true);
    setEmotion('Disciplined');
    setNotes('');
    setFormError('');
  };

  const handleStartEdit = (entry: TradingJournalEntry) => {
    setEditingId(entry.id);
    setTradeDate(entry.tradeDate);
    setSelectedDate(entry.tradeDate);
    const [ey, em] = entry.tradeDate.split('-').map(Number);
    if (ey && em) {
      setViewYear(ey);
      setViewMonth(em - 1);
    }
    setSymbol(entry.symbol);
    setSession(entry.session);
    setDirection(entry.direction);
    setSetupConcept(entry.setupConcept);
    setOutcome(entry.outcome);
    setRMultiple(String(entry.rMultiple));
    setPnlAmount(String(entry.pnlAmount));
    setCurrency(entry.currency);
    setEntryPrice(entry.entryPrice);
    setStopLoss(entry.stopLoss);
    setTakeProfit(entry.takeProfit);
    if (entry.entryPrice || entry.stopLoss || entry.takeProfit) {
      setShowLevels(true);
    }
    setFollowedRules(entry.followedRules);
    setEmotion(entry.emotion);
    setNotes(entry.notes);
    setFormError('');
    setStatusMessage('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleOutcomePreset = (nextOutcome: JournalOutcome) => {
    setOutcome(nextOutcome);
    if (nextOutcome === 'Study') {
      setDirection('Study');
      setRMultiple('0');
      setPnlAmount('0');
    } else if (nextOutcome === 'Breakeven') {
      if (direction === 'Study') setDirection('Long');
      setRMultiple('0');
      setPnlAmount('0');
    } else if (nextOutcome === 'Loss') {
      if (direction === 'Study') setDirection('Long');
      const currentR = Number(rMultiple);
      if (!Number.isFinite(currentR) || currentR >= 0) {
        setRMultiple('-1.0');
      }
      const currentPnl = Number(pnlAmount);
      if (Number.isFinite(currentPnl) && currentPnl > 0) {
        setPnlAmount(String(-currentPnl));
      }
    } else {
      if (direction === 'Study') setDirection('Long');
      const currentR = Number(rMultiple);
      if (!Number.isFinite(currentR) || currentR <= 0) {
        setRMultiple('2.0');
      }
      const currentPnl = Number(pnlAmount);
      if (Number.isFinite(currentPnl) && currentPnl < 0) {
        setPnlAmount(String(Math.abs(currentPnl)));
      }
    }
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setStatusMessage('');

    const parsedR = Number(rMultiple || 0);
    const parsedPnl = Number(pnlAmount || 0);

    if (!Number.isFinite(parsedR)) {
      setFormError('Enter a valid number for R-Multiple (for example 2.5 or -1).');
      return;
    }
    if (!Number.isFinite(parsedPnl)) {
      setFormError('Enter a valid number for Net P&L (use 0 for paper study).');
      return;
    }

    setSaving(true);
    try {
      await saveStudentJournalEntry({
        id: editingId || undefined,
        userId,
        tradeDate,
        symbol,
        session,
        direction,
        setupConcept,
        entryPrice: showLevels ? entryPrice : '',
        stopLoss: showLevels ? stopLoss : '',
        takeProfit: showLevels ? takeProfit : '',
        rMultiple: parsedR,
        pnlAmount: parsedPnl,
        currency,
        outcome,
        followedRules,
        emotion,
        notes,
      });

      const savedDate = tradeDate;
      const [sy, sm] = savedDate.split('-').map(Number);
      if (sy && sm) {
        setViewYear(sy);
        setViewMonth(sm - 1);
      }
      setSelectedDate(savedDate);
      setListScope('day');

      const wasEditing = Boolean(editingId);
      resetForm(savedDate);
      setStatusMessage(
        wasEditing
          ? 'Journal entry updated on your calendar.'
          : 'Journal entry logged to your calendar.'
      );
      await onReload();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save journal entry.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    setBusyDeleteId(entryId);
    setStatusMessage('');
    try {
      await deleteStudentJournalEntry(entryId);
      if (editingId === entryId) {
        resetForm(selectedDate);
      }
      setStatusMessage('Journal entry removed.');
      await onReload();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to delete journal entry.'
      );
    } finally {
      setBusyDeleteId(null);
    }
  };

  const handleExportCsv = () => {
    const source = monthEntries.length > 0 ? monthEntries : entries;
    if (source.length === 0) return;

    const escapeCsv = (val: string | number | boolean) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const headers = [
      'Date',
      'Symbol',
      'Session',
      'Direction',
      'Setup Concept',
      'Outcome',
      'R-Multiple',
      'Net P&L',
      'Currency',
      'Entry',
      'Stop Loss',
      'Take Profit',
      'Followed Rules',
      'Mindset',
      'Notes',
    ];

    const rows = source.map((e) =>
      [
        e.tradeDate,
        e.symbol,
        e.session,
        e.direction,
        e.setupConcept,
        e.outcome,
        e.rMultiple,
        e.pnlAmount,
        e.currency,
        e.entryPrice,
        e.stopLoss,
        e.takeProfit,
        e.followedRules ? 'Yes' : 'No',
        e.emotion,
        e.notes,
      ]
        .map(escapeCsv)
        .join(',')
    );

    downloadTextFile(
      `alphorix_trading_journal_${monthPrefix}.csv`,
      [headers.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  return (
    <div className="space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="text-xs text-slate-400">Student Portal / Trading Journal</div>
          <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
            Calendar Trading Journal
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Click any calendar day to review executions, log ICT setups and paper studies, and monitor rule discipline across each week.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className="px-3.5 py-2 rounded-lg border border-white/15 hover:bg-white/5 disabled:opacity-40 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm(selectedDate);
              formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Entry
          </button>
        </div>
      </div>

      {/* Monthly KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0B1222] border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">Monthly Net R ({monthLabel})</div>
          <div
            className={`font-mono text-2xl font-semibold tabular-nums ${
              monthStats.netR > 0
                ? 'text-emerald-400'
                : monthStats.netR < 0
                  ? 'text-rose-400'
                  : 'text-white'
            }`}
          >
            {formatSignedR(monthStats.netR)}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {monthStats.total} logged {monthStats.total === 1 ? 'entry' : 'entries'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0B1222] border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">Monthly Net P&amp;L</div>
          <div
            className={`font-mono text-2xl font-semibold tabular-nums ${
              (currency === 'USD' ? monthStats.netUsd : monthStats.netInr) > 0
                ? 'text-emerald-400'
                : (currency === 'USD' ? monthStats.netUsd : monthStats.netInr) < 0
                  ? 'text-rose-400'
                  : 'text-white'
            }`}
          >
            {monthStats.netInr !== 0 || monthStats.netUsd === 0
              ? formatSignedPnl(monthStats.netInr, 'INR')
              : formatSignedPnl(monthStats.netUsd, 'USD')}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {monthStats.netUsd !== 0 && monthStats.netInr !== 0
              ? `Plus ${formatSignedPnl(monthStats.netUsd, 'USD')} USD`
              : 'Realized logged figure'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0B1222] border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">Execution Win Rate</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {monthStats.winRate}%
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {monthStats.wins}W · {monthStats.losses}L · {monthStats.breakevens}BE
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0B1222] border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">Checklist Adherence</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {monthStats.ruleRate}%
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {monthStats.studies} study / backtest {monthStats.studies === 1 ? 'log' : 'logs'}
          </div>
        </div>
      </div>

      {/* Main Two-Column Calendar + Professional Journal Column */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Monthly Interactive Calendar */}
        <div className="xl:col-span-7 bg-[#0B1222] border border-white/10 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="w-4 h-4 text-emerald-400 shrink-0" />
              <h2 className="font-display text-lg font-semibold text-white">
                {monthLabel}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="p-2 rounded-lg border border-white/10 hover:bg-white/5 text-slate-300 hover:text-white transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-3 py-1.5 rounded-lg border border-white/10 hover:bg-white/5 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="p-2 rounded-lg border border-white/10 hover:bg-white/5 text-slate-300 hover:text-white transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-400">
            {WEEKDAY_LABELS.map((day) => (
              <div key={day} className="py-1.5">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          {loading ? (
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 35 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-20 sm:h-24 rounded-lg bg-[#080D1A] border border-white/5"
                />
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              {calendarWeeks.map((week) => (
                <div key={week.weekIndex} className="grid grid-cols-7 gap-1.5">
                  {week.cells.map((cell, idx) => {
                    if (!cell.iso || !cell.dayNum) {
                      return (
                        <div
                          key={`empty_${week.weekIndex}_${idx}`}
                          className="h-20 sm:h-24 rounded-lg bg-[#060911]/50 border border-white/[0.04]"
                        />
                      );
                    }

                    const isSelected = cell.iso === selectedDate;
                    const isToday = cell.iso === todayIso;
                    const hasEntries = cell.dayEntries.length > 0;
                    const netDayPnl = cell.netInr + cell.netUsd;
                    const isPositiveDay =
                      hasEntries && (cell.netR > 0 || (cell.netR === 0 && netDayPnl > 0));
                    const isNegativeDay =
                      hasEntries && (cell.netR < 0 || (cell.netR === 0 && netDayPnl < 0));

                    const surfaceClass = isPositiveDay
                      ? 'bg-emerald-500/12 border-emerald-500/35 hover:border-emerald-400/60'
                      : isNegativeDay
                        ? 'bg-rose-500/12 border-rose-500/35 hover:border-rose-400/60'
                        : hasEntries
                          ? 'bg-slate-500/12 border-white/20 hover:border-white/35'
                          : 'bg-[#080D1A] border-white/10 hover:border-white/25';

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => handleSelectCalendarDate(cell.iso as string)}
                        className={`h-20 sm:h-24 p-2 rounded-lg border text-left flex flex-col justify-between transition-colors ${surfaceClass} ${
                          isSelected ? 'ring-2 ring-emerald-400 border-emerald-400' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span
                            className={`font-mono text-xs tabular-nums ${
                              isToday
                                ? 'text-emerald-400 font-semibold'
                                : isSelected
                                  ? 'text-white font-semibold'
                                  : 'text-slate-300'
                            }`}
                          >
                            {cell.dayNum}
                          </span>
                          {hasEntries && (
                            <span className="font-mono text-[10px] tabular-nums text-slate-400">
                              {cell.dayEntries.length}x
                            </span>
                          )}
                        </div>

                        {hasEntries ? (
                          <div className="space-y-0.5 w-full overflow-hidden">
                            <div
                              className={`font-mono text-[11px] sm:text-xs font-semibold tabular-nums truncate ${
                                isPositiveDay
                                  ? 'text-emerald-300'
                                  : isNegativeDay
                                    ? 'text-rose-300'
                                    : 'text-slate-200'
                              }`}
                            >
                              {cell.netR !== 0
                                ? formatSignedR(cell.netR)
                                : cell.dayEntries[0].outcome}
                            </div>
                            <div className="font-mono text-[10px] tabular-nums text-slate-400 truncate hidden sm:block">
                              {cell.netInr !== 0
                                ? formatSignedPnl(cell.netInr, 'INR')
                                : cell.netUsd !== 0
                                  ? formatSignedPnl(cell.netUsd, 'USD')
                                  : cell.dayEntries[0].symbol}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-600 hidden sm:block">
                            No log
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {/* Weekly Performance Summary */}
          <div className="pt-3 border-t border-white/10">
            <div className="text-xs font-medium text-slate-400 mb-2">
              Weekly Breakdown ({monthLabel})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {calendarWeeks.map((week) => (
                <div
                  key={week.weekIndex}
                  className="px-3 py-2 rounded-lg bg-[#080D1A] border border-white/10 flex flex-col gap-0.5"
                >
                  <div className="text-[11px] text-slate-400 flex items-center justify-between">
                    <span>Week {week.weekIndex}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {week.tradeCount}
                    </span>
                  </div>
                  <div
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      week.netR > 0
                        ? 'text-emerald-400'
                        : week.netR < 0
                          ? 'text-rose-400'
                          : 'text-slate-300'
                    }`}
                  >
                    {formatSignedR(week.netR)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Structured Journal Column (Form) */}
        <form
          ref={formRef}
          onSubmit={handleSubmitEntry}
          className="xl:col-span-5 bg-[#0B1222] border border-white/10 rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
            <div>
              <div className="text-xs text-emerald-400 font-medium">
                {editingId ? 'Edit Journal Record' : 'Log Execution or Study'}
              </div>
              <h2 className="font-display text-lg font-semibold text-white mt-0.5">
                {formatReadableDate(tradeDate)}
              </h2>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm(selectedDate)}
                className="px-2.5 py-1 rounded-lg border border-white/15 hover:bg-white/5 text-xs text-slate-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>

          {/* Quick Market Presets */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400">Quick Market Preset</div>
            <div className="flex flex-wrap gap-1.5">
              {SYMBOL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSymbol(preset)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors border ${
                    symbol === preset
                      ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-[#080D1A] text-slate-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Date</span>
              <input
                type="date"
                required
                value={tradeDate}
                onChange={(e) => setTradeDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white font-mono"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Killzone / Session</span>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white"
              >
                {SESSION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Instrument / Pair</span>
              <input
                type="text"
                required
                maxLength={32}
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. XAUUSD, NIFTY 50"
                className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white font-mono"
              />
            </label>

            <div className="space-y-1">
              <span className="text-xs text-slate-300 block">Direction</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#060911] border border-white/15">
                {(['Long', 'Short', 'Study'] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => setDirection(dir)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      direction === dir
                        ? dir === 'Long'
                          ? 'bg-emerald-600 text-white'
                          : dir === 'Short'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {dir}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">ICT Setup / Concept</span>
            <select
              value={setupConcept}
              onChange={(e) => setSetupConcept(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white"
            >
              {SETUP_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          {/* Outcome Quick Selector */}
          <div className="space-y-1">
            <span className="text-xs text-slate-300 block">Result Outcome</span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#060911] border border-white/15">
              {(['Win', 'Loss', 'Breakeven', 'Study'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleOutcomePreset(item)}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    outcome === item
                      ? item === 'Win'
                        ? 'bg-emerald-600 text-white'
                        : item === 'Loss'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-700 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">R-Multiple</span>
              <input
                type="number"
                step="0.1"
                min={-50}
                max={100}
                value={rMultiple}
                onChange={(e) => setRMultiple(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white font-mono tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Net P&amp;L</span>
              <input
                type="number"
                step="0.01"
                value={pnlAmount}
                onChange={(e) => setPnlAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white font-mono tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as JournalCurrency)}
                className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white font-mono"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </label>
          </div>

          {/* Optional Entry / SL / TP toggle */}
          <div>
            <button
              type="button"
              onClick={() => setShowLevels((v) => !v)}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
            >
              {showLevels ? '− Hide Entry / SL / TP prices' : '+ Add Entry / SL / TP prices (optional)'}
            </button>
            {showLevels && (
              <div className="grid grid-cols-3 gap-2.5 mt-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Entry</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={entryPrice}
                    onChange={(e) => setEntryPrice(e.target.value)}
                    placeholder="2642.5"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#060911] border border-white/15 text-xs text-white font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Stop Loss</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    placeholder="2638.0"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#060911] border border-white/15 text-xs text-white font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Take Profit</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    placeholder="2651.5"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#060911] border border-white/15 text-xs text-white font-mono"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Mindset State</span>
              <select
                value={emotion}
                onChange={(e) => setEmotion(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white"
              >
                {EMOTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2.5 pt-4 cursor-pointer text-xs text-slate-200 select-none">
              <input
                type="checkbox"
                checked={followedRules}
                onChange={(e) => setFollowedRules(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>Followed ICT checklist &amp; risk limit</span>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Execution Notes / Lesson</span>
            <textarea
              rows={3}
              maxLength={1500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Wait for London sweep before FVG entry, respected 1% max risk..."
              className="w-full px-3 py-2 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white placeholder:text-slate-500"
            />
          </label>

          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {formError}
            </div>
          )}

          {statusMessage && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs sm:text-sm font-semibold text-white transition-colors"
          >
            {saving
              ? 'Saving Journal Entry...'
              : editingId
                ? 'Update Journal Entry'
                : 'Save to Trading Calendar'}
          </button>
        </form>
      </div>

      {/* Professional Journal Ledger Section */}
      <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex p-1 rounded-lg bg-[#060911] border border-white/10 relative">
              {(
                [
                  { id: 'day', label: `${formatReadableDate(selectedDate)} (${selectedDayEntries.length})` },
                  { id: 'month', label: `All ${monthLabel} (${monthEntries.length})` },
                ] as const
              ).map((tab) => {
                const active = listScope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setListScope(tab.id)}
                    className={`relative px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="journal-scope-tab"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-emerald-600/25 border border-emerald-500/40"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(['All', 'Win', 'Loss', 'Breakeven', 'Study'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOutcomeFilter(f)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    outcomeFilter === f
                      ? 'bg-white/10 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter pair, setup, notes..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        {displayedEntries.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-300">
              {listScope === 'day'
                ? `No journal entries logged for ${formatReadableDate(selectedDate)} yet.`
                : `No entries match your filter for ${monthLabel}.`}
            </p>
            <p className="text-xs text-slate-500">
              Use the journal column above to log a trade execution, ICT setup observation, or backtest session.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Date</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Instrument</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Session</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Setup &amp; Notes</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Outcome</th>
                  <th className="py-3 px-3 font-medium text-right whitespace-nowrap">R</th>
                  <th className="py-3 px-3 font-medium text-right whitespace-nowrap">Net P&amp;L</th>
                  <th className="py-3 px-3 font-medium text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {displayedEntries.map((entry) => {
                  const isWin = entry.outcome === 'Win';
                  const isLoss = entry.outcome === 'Loss';

                  return (
                    <tr key={entry.id} className="hover:bg-white/[0.02] align-top">
                      <td className="py-3 px-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                        {entry.tradeDate}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-white">
                          {entry.symbol}
                        </div>
                        <div
                          className={`text-[11px] ${
                            entry.direction === 'Long'
                              ? 'text-emerald-400'
                              : entry.direction === 'Short'
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {entry.direction}
                          {(entry.entryPrice || entry.stopLoss || entry.takeProfit) && (
                            <span className="text-slate-500 font-mono">
                              {' '}
                              · {entry.entryPrice || '—'} / {entry.stopLoss || '—'} / {entry.takeProfit || '—'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                        <div>{entry.session}</div>
                        <div className="text-[11px] text-slate-500">{entry.emotion}</div>
                      </td>
                      <td className="py-3 px-3 min-w-[220px] max-w-sm">
                        <div className="text-white font-medium flex items-center gap-2">
                          <span>{entry.setupConcept}</span>
                          <span className="text-[11px] text-slate-400 font-normal">
                            · {entry.followedRules ? 'Rules followed' : 'Rule break'}
                          </span>
                        </div>
                        {entry.notes && (
                          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed line-clamp-2">
                            {entry.notes}
                          </p>
                        )}
                      </td>
                      <td
                        className={`py-3 px-3 font-medium whitespace-nowrap ${
                          isWin
                            ? 'text-emerald-400'
                            : isLoss
                              ? 'text-rose-400'
                              : 'text-slate-300'
                        }`}
                      >
                        {entry.outcome}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          entry.rMultiple > 0
                            ? 'text-emerald-400'
                            : entry.rMultiple < 0
                              ? 'text-rose-400'
                              : 'text-slate-300'
                        }`}
                      >
                        {formatSignedR(entry.rMultiple)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          entry.pnlAmount > 0
                            ? 'text-emerald-400'
                            : entry.pnlAmount < 0
                              ? 'text-rose-400'
                              : 'text-slate-300'
                        }`}
                      >
                        {formatSignedPnl(entry.pnlAmount, entry.currency)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(entry)}
                            className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white hover:border-emerald-500/40 transition-colors"
                            title="Edit entry"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyDeleteId === entry.id}
                            onClick={() => handleDeleteEntry(entry.id)}
                            className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-rose-300 hover:border-rose-500/40 transition-colors disabled:opacity-40"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
