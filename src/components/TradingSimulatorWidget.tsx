import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatInr } from '../utils/formatters';

interface CandlePoint {
  open: number;
  high: number;
  low: number;
  close: number;
  label?: string;
}

export interface SimulationScenario {
  id: string;
  roundNumber: number;
  badge: string;
  title: string;
  instrument: string;
  timeframe: string;
  beginnerQuestion: string;
  simpleClue: string;
  hintText: string;
  correctSide: 'BUY' | 'SELL';
  entryPrice: number;
  stopLossPrice: number;
  targetPrice: number;
  zoneLabel: string;
  zoneMin: number;
  zoneMax: number;
  setupCandles: CandlePoint[];
  revealCandles: CandlePoint[];
  correctExplanation: string;
  oppositeExplanation: string;
  stageRecommendationId: string;
  stageRecommendationLabel: string;
}

export const SIMULATION_SCENARIOS: SimulationScenario[] = [
  {
    id: 'round-liquidity-bounce',
    roundNumber: 1,
    badge: 'Round 01 · Beginner Basics',
    title: 'Sudden Dip Below Yesterday’s Low',
    instrument: 'NIFTY 50 · Practice Chart',
    timeframe: '15-Minute View',
    beginnerQuestion:
      'Price dipped just below a clear support line, then quickly snapped back up with a strong green candle. What do you expect next?',
    simpleClue:
      'Many beginners panic-sell the dip, while experienced traders notice buyers stepped in fast right after weak sell orders were cleared.',
    hintText:
      'Notice the long bottom wick piercing the dashed support line followed by a strong close back above it. That usually signals upward buying strength.',
    correctSide: 'BUY',
    entryPrice: 24210,
    stopLossPrice: 24155,
    targetPrice: 24345,
    zoneLabel: 'Support Sweep Zone',
    zoneMin: 24165,
    zoneMax: 24198,
    setupCandles: [
      { open: 24245, high: 24262, low: 24228, close: 24235 },
      { open: 24235, high: 24244, low: 24208, close: 24214 },
      { open: 24214, high: 24230, low: 24198, close: 24222 },
      { open: 24222, high: 24228, low: 24194, close: 24202 },
      { open: 24202, high: 24212, low: 24188, close: 24196 },
      { open: 24196, high: 24204, low: 24184, close: 24195 },
      { open: 24195, high: 24200, low: 24160, close: 24192, label: 'Sweep' },
      { open: 24192, high: 24216, low: 24188, close: 24210, label: 'Decision' },
    ],
    revealCandles: [
      { open: 24210, high: 24236, low: 24205, close: 24232 },
      { open: 24232, high: 24258, low: 24226, close: 24250 },
      { open: 24250, high: 24268, low: 24238, close: 24246 },
      { open: 24246, high: 24282, low: 24242, close: 24278 },
      { open: 24278, high: 24305, low: 24270, close: 24298 },
      { open: 24298, high: 24328, low: 24292, close: 24322 },
      { open: 24322, high: 24354, low: 24316, close: 24348, label: 'Target Reached' },
      { open: 24348, high: 24362, low: 24334, close: 24344 },
    ],
    correctExplanation:
      'Nice observation. Price dipped just long enough to clear rushed sellers below support, then expanded upward toward the target. This exact "sweep and shift" rule is taught in clear beginner language in Stage 1.',
    oppositeExplanation:
      'The market moved upward instead, hitting our protective Stop Loss early so only a small 1% practice step was lost. With a fixed Stop Loss, one wrong guess never hurts your account—and Stage 1 shows how to spot that upward snap before clicking.',
    stageRecommendationId: 'starter',
    stageRecommendationLabel: 'Learned in Stage 1 · Starter (₹299)',
  },
  {
    id: 'round-bull-trap',
    roundNumber: 2,
    badge: 'Round 02 · Spotting Traps',
    title: 'False Breakout Above a Ceiling',
    instrument: 'XAUUSD (Gold) · Practice Chart',
    timeframe: '15-Minute View',
    beginnerQuestion:
      'Price poked briefly above a flat ceiling, then immediately printed a heavy red candle closing back below that ceiling. Buy or Sell?',
    simpleClue:
      'When price fails to stay above an obvious ceiling and snaps right back down, late breakout buyers often get trapped.',
    hintText:
      'Look at candle #7 poking high and candle #8 closing sharply red below the ceiling line. Downward rejection is taking control.',
    correctSide: 'SELL',
    entryPrice: 2652,
    stopLossPrice: 2663,
    targetPrice: 2624,
    zoneLabel: 'Resistance Trap Zone',
    zoneMin: 2655,
    zoneMax: 2662,
    setupCandles: [
      { open: 2636, high: 2644, low: 2633, close: 2642 },
      { open: 2642, high: 2652, low: 2640, close: 2650 },
      { open: 2650, high: 2657, low: 2645, close: 2648 },
      { open: 2648, high: 2654, low: 2642, close: 2646 },
      { open: 2646, high: 2656, low: 2644, close: 2655 },
      { open: 2655, high: 2659, low: 2650, close: 2654 },
      { open: 2654, high: 2665, low: 2652, close: 2656, label: 'Trap High' },
      { open: 2656, high: 2658, low: 2649, close: 2652, label: 'Decision' },
    ],
    revealCandles: [
      { open: 2652, high: 2654, low: 2643, close: 2645 },
      { open: 2645, high: 2649, low: 2639, close: 2641 },
      { open: 2641, high: 2645, low: 2634, close: 2636 },
      { open: 2636, high: 2639, low: 2630, close: 2632 },
      { open: 2632, high: 2635, low: 2627, close: 2629 },
      { open: 2629, high: 2631, low: 2622, close: 2624, label: 'Target Reached' },
      { open: 2624, high: 2628, low: 2620, close: 2625 },
      { open: 2625, high: 2630, low: 2622, close: 2627 },
    ],
    correctExplanation:
      'Clean read! Failing to hold above a visible ceiling is a classic breakout trap. Reading this structure calmly keeps beginners out of FOMO buys and teaches patience.',
    oppositeExplanation:
      'Price rejected downward right after the trap and touched the protective Stop Loss. Notice how predefined risk capped the loss at -1%—avoiding false breakouts is a core focus inside Stage 1 & Stage 2.',
    stageRecommendationId: 'starter',
    stageRecommendationLabel: 'Trap Recognition in Stage 1 & Stage 2',
  },
  {
    id: 'round-fvg-pullback',
    roundNumber: 3,
    badge: 'Round 03 · ICT Gap Pullback',
    title: 'Calm Pullback Into an Imbalance Box',
    instrument: 'EURUSD · Practice Chart',
    timeframe: '15-Minute View',
    beginnerQuestion:
      'A strong upward push left a clean shaded gap box behind, and price has calmly pulled back right into that zone. Buy or Sell?',
    simpleClue:
      'You do not have to chase fast green candles. Structured traders wait patiently for price to return into the highlighted Fair Value Gap.',
    hintText:
      'The overall surge climbed strongly upward and the green-tinted imbalance zone is holding the pullback cleanly. Expect continuation higher.',
    correctSide: 'BUY',
    entryPrice: 1.0842,
    stopLossPrice: 1.0825,
    targetPrice: 1.0884,
    zoneLabel: 'Fair Value Gap (FVG)',
    zoneMin: 1.0835,
    zoneMax: 1.0846,
    setupCandles: [
      { open: 1.0818, high: 1.0824, low: 1.0814, close: 1.0822 },
      { open: 1.0822, high: 1.0831, low: 1.0820, close: 1.0829 },
      { open: 1.0829, high: 1.0852, low: 1.0828, close: 1.0850, label: 'Strong Push' },
      { open: 1.0850, high: 1.0862, low: 1.0846, close: 1.0858 },
      { open: 1.0858, high: 1.0860, low: 1.0849, close: 1.0851 },
      { open: 1.0851, high: 1.0853, low: 1.0842, close: 1.0844 },
      { open: 1.0844, high: 1.0847, low: 1.0838, close: 1.0840 },
      { open: 1.0840, high: 1.0845, low: 1.0837, close: 1.0842, label: 'Decision' },
    ],
    revealCandles: [
      { open: 1.0842, high: 1.0851, low: 1.0840, close: 1.0849 },
      { open: 1.0849, high: 1.0858, low: 1.0846, close: 1.0856 },
      { open: 1.0856, high: 1.0865, low: 1.0852, close: 1.0863 },
      { open: 1.0863, high: 1.0872, low: 1.0859, close: 1.0870 },
      { open: 1.0870, high: 1.0877, low: 1.0866, close: 1.0875 },
      { open: 1.0875, high: 1.0886, low: 1.0872, close: 1.0884, label: 'Target Reached' },
      { open: 1.0884, high: 1.0889, low: 1.0879, close: 1.0883 },
      { open: 1.0883, high: 1.0887, low: 1.0878, close: 1.0882 },
    ],
    correctExplanation:
      'Strong patience! Waiting for price to pull back into an ICT Fair Value Gap avoids chasing tops and gives you tight, defined risk control. Stage 2 covers every FVG rule in detail.',
    oppositeExplanation:
      'Because the upward displacement and imbalance zone favored buyers, selling here was stopped out at the small fixed Stop Loss. Learning how to map Fair Value Gaps in Stage 2 (₹499) turns guessing into structured chart reading.',
    stageRecommendationId: 'complete-course',
    stageRecommendationLabel: 'Full ICT Mechanics in Stage 2 · Complete Course (₹499)',
  },
  {
    id: 'round-killzone-shift',
    roundNumber: 4,
    badge: 'Round 04 · Session Timing',
    title: 'London Open Structure Breakdown',
    instrument: 'BANKNIFTY / Index Practice',
    timeframe: '15-Minute View',
    beginnerQuestion:
      'After breaking lower with speed, price bounced gently up to retest the broken floor. Which move aligns with the new downward trend?',
    simpleClue:
      'An old floor that breaks downward often acts like a ceiling when price comes back to test it.',
    hintText:
      'Big red drop broke the quiet range, followed by a weak bounce right back into the shaded breakdown block. Downward continuation is next.',
    correctSide: 'SELL',
    entryPrice: 51420,
    stopLossPrice: 51530,
    targetPrice: 51140,
    zoneLabel: 'Breakdown Retest Zone',
    zoneMin: 51405,
    zoneMax: 51470,
    setupCandles: [
      { open: 51460, high: 51495, low: 51440, close: 51480 },
      { open: 51480, high: 51510, low: 51462, close: 51470 },
      { open: 51470, high: 51485, low: 51380, close: 51392, label: 'Break Down' },
      { open: 51392, high: 51405, low: 51340, close: 51355 },
      { open: 51355, high: 51388, low: 51348, close: 51380 },
      { open: 51380, high: 51412, low: 51372, close: 51406 },
      { open: 51406, high: 51442, low: 51398, close: 51435 },
      { open: 51435, high: 51448, low: 51410, close: 51420, label: 'Decision' },
    ],
    revealCandles: [
      { open: 51420, high: 51432, low: 51375, close: 51384 },
      { open: 51384, high: 51392, low: 51332, close: 51342 },
      { open: 51342, high: 51355, low: 51295, close: 51305 },
      { open: 51305, high: 51320, low: 51250, close: 51262 },
      { open: 51262, high: 51278, low: 51205, close: 51218 },
      { open: 51218, high: 51232, low: 51155, close: 51170 },
      { open: 51170, high: 51185, low: 51128, close: 51142, label: 'Target Reached' },
      { open: 51142, high: 51165, low: 51122, close: 51148 },
    ],
    correctExplanation:
      'Excellent structure read! Price broke downward, retested the zone calmly, and expanded toward lower liquidity. Combined with session timing and weekly mentorship feedback, beginners build real chart confidence step by step.',
    oppositeExplanation:
      'Sellers defended that retest ceiling and drove price lower. Notice again: a pre-planned Stop Loss protects 99% of your virtual account while you learn. Stage 2 & Stage 3 teach session structure so you trade with calm clarity.',
    stageRecommendationId: 'mentorship',
    stageRecommendationLabel: 'Guided Practice in Stage 2 & Stage 3 Mentorship',
  },
];

export const INITIAL_VIRTUAL_BALANCE = 100000;
export const RISK_PER_ROUND_INR = 1000;
export const REWARD_PER_WIN_INR = 2400;

interface TradingSimulatorWidgetProps {
  embedded?: boolean;
  onExploreStage: (courseId?: string) => void;
  onOpenFullSimulator?: () => void;
}

export const TradingSimulatorWidget: React.FC<TradingSimulatorWidgetProps> = ({
  embedded = false,
  onExploreStage,
  onOpenFullSimulator,
}) => {
  const [scenarioIdx, setScenarioIdx] = React.useState(0);
  const [selectedSide, setSelectedSide] = React.useState<'BUY' | 'SELL' | null>(null);
  const [revealStep, setRevealStep] = React.useState(0);
  const [showHint, setShowHint] = React.useState(false);

  const [virtualBalance, setVirtualBalance] = React.useState(INITIAL_VIRTUAL_BALANCE);
  const [roundResults, setRoundResults] = React.useState<
    Record<string, { choice: 'BUY' | 'SELL'; matched: boolean; deltaInr: number }>
  >({});

  const scenario = SIMULATION_SCENARIOS[scenarioIdx];
  const totalReveal = scenario.revealCandles.length;
  const isAnimating = selectedSide !== null && revealStep < totalReveal;
  const isRoundComplete = selectedSide !== null && revealStep >= totalReveal;

  React.useEffect(() => {
    if (!selectedSide || revealStep >= totalReveal) return;
    const timer = window.setTimeout(() => {
      setRevealStep((prev) => Math.min(totalReveal, prev + 1));
    }, 170);
    return () => window.clearTimeout(timer);
  }, [selectedSide, revealStep, totalReveal]);

  const handleChooseSide = (choice: 'BUY' | 'SELL') => {
    if (selectedSide !== null) return;
    setSelectedSide(choice);
    setRevealStep(1);

    setRoundResults((prev) => {
      if (prev[scenario.id]) return prev;
      const matched = choice === scenario.correctSide;
      const deltaInr = matched ? REWARD_PER_WIN_INR : -RISK_PER_ROUND_INR;
      setVirtualBalance((b) => b + deltaInr);
      return {
        ...prev,
        [scenario.id]: { choice, matched, deltaInr },
      };
    });
  };

  const handleSelectScenario = (index: number) => {
    setScenarioIdx(index);
    setSelectedSide(null);
    setRevealStep(0);
    setShowHint(false);
  };

  const handleReplayRound = () => {
    setSelectedSide(null);
    setRevealStep(0);
  };

  const handleResetAll = () => {
    setScenarioIdx(0);
    setSelectedSide(null);
    setRevealStep(0);
    setShowHint(false);
    setVirtualBalance(INITIAL_VIRTUAL_BALANCE);
    setRoundResults({});
  };

  const visibleCandles = React.useMemo(
    () => [...scenario.setupCandles, ...scenario.revealCandles.slice(0, revealStep)],
    [scenario, revealStep]
  );

  const priceBounds = React.useMemo(() => {
    const all = [...scenario.setupCandles, ...scenario.revealCandles];
    let min = Math.min(scenario.stopLossPrice, scenario.targetPrice, scenario.zoneMin);
    let max = Math.max(scenario.stopLossPrice, scenario.targetPrice, scenario.zoneMax);
    for (const c of all) {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    const pad = (max - min) * 0.12;
    return { min: min - pad, max: max + pad };
  }, [scenario]);

  const svgWidth = 760;
  const svgHeight = 360;
  const padLeft = 20;
  const padRight = 76;
  const padTop = 26;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const totalSlots = scenario.setupCandles.length + scenario.revealCandles.length;
  const slotW = plotW / totalSlots;

  const priceToY = (p: number) => {
    const ratio = (p - priceBounds.min) / Math.max(priceBounds.max - priceBounds.min, 0.0001);
    return padTop + plotH - ratio * plotH;
  };

  const currentLastCandle = visibleCandles[visibleCandles.length - 1];
  const currentLastPrice = currentLastCandle.close;
  const matchedRound = selectedSide === scenario.correctSide;

  const activeStopPrice =
    selectedSide === null
      ? null
      : selectedSide === scenario.correctSide
        ? scenario.stopLossPrice
        : scenario.entryPrice + (scenario.entryPrice - scenario.stopLossPrice);
  const activeTargetPrice =
    selectedSide === null
      ? null
      : selectedSide === scenario.correctSide
        ? scenario.targetPrice
        : scenario.entryPrice - (scenario.targetPrice - scenario.entryPrice) * 0.4;

  const liveProgressRatio = totalReveal > 0 ? revealStep / totalReveal : 0;
  const liveSimulatedDelta =
    selectedSide === null
      ? 0
      : matchedRound
        ? Math.round(REWARD_PER_WIN_INR * liveProgressRatio)
        : -Math.round(RISK_PER_ROUND_INR * Math.min(1, liveProgressRatio * 1.6));

  const formatPrice = (val: number) =>
    scenario.entryPrice < 10 ? val.toFixed(4) : Math.round(val).toLocaleString('en-IN');

  const completedRoundsCount = Object.keys(roundResults).length;
  const winsCount = Object.values(roundResults).filter((r) => r.matched).length;

  return (
    <div className="space-y-8">
      {embedded && (
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-medium text-emerald-400">
              Interactive Market Simulator · Free Practice Quiz
            </div>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Try Trading Right Here: Buy or Sell Simulation
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              No experience required. Read a quick 2-line chart clue below, pick <strong className="text-white">Buy</strong> or <strong className="text-white">Sell</strong>, and watch the candlesticks move across the screen to see how chart discipline protects virtual capital.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetAll}
              className="px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B1222] hover:bg-white/5 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              Reset Score
            </button>
            {onOpenFullSimulator && (
              <button
                type="button"
                onClick={onOpenFullSimulator}
                className="px-4 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-600/15 hover:bg-emerald-600/25 text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                Full Simulator Page
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scenario Round Selector & Virtual Balance Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {SIMULATION_SCENARIOS.map((item, idx) => {
            const isActive = idx === scenarioIdx;
            const result = roundResults[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectScenario(idx)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                  isActive
                    ? 'bg-emerald-600/20 border-emerald-500/50 text-white'
                    : 'bg-[#0B1222] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <span className="font-mono text-emerald-400">0{item.roundNumber}</span>
                <span>{item.title}</span>
                {result && (
                  <span
                    className={`font-mono text-[11px] ${
                      result.matched ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {result.matched ? '✓' : '·'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          {!embedded && (
            <button
              type="button"
              onClick={handleResetAll}
              className="px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/5 text-slate-300 inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              Reset Score
            </button>
          )}
          <div>
            <span className="text-slate-400">Practice Balance: </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {formatInr(virtualBalance)}
            </span>
          </div>
          <div>
            <span className="text-slate-400">Completed: </span>
            <span className="font-mono font-semibold text-emerald-400 tabular-nums">
              {completedRoundsCount}/{SIMULATION_SCENARIOS.length}
            </span>
          </div>
        </div>
      </div>

      {/* Two-Zone Market Simulator Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Moving Market Candlestick Canvas */}
        <div className="lg:col-span-7 bg-[#0B1222] border border-white/10 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/10 bg-[#080D1A] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-mono font-semibold text-white">
                {scenario.instrument}
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-400">{scenario.timeframe}</span>
            </div>

            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span className="text-slate-400">
                Price: <strong className="text-white">{formatPrice(currentLastPrice)}</strong>
              </span>
              {selectedSide !== null && (
                <span
                  className={`font-semibold ${
                    liveSimulatedDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  Sim P&amp;L: {liveSimulatedDelta >= 0 ? '+' : ''}
                  {formatInr(liveSimulatedDelta)}
                </span>
              )}
            </div>
          </div>

          <div className="p-3 sm:p-5 bg-[#060911]">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label={`${scenario.instrument} simulated trading chart`}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const p = priceBounds.min + (priceBounds.max - priceBounds.min) * t;
                const y = priceToY(p);
                return (
                  <g key={t}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="rgba(148,163,184,0.12)"
                      strokeWidth="1"
                    />
                    <text
                      x={svgWidth - padRight + 8}
                      y={y + 4}
                      fill="#64748B"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {formatPrice(p)}
                    </text>
                  </g>
                );
              })}

              {(() => {
                const yTop = priceToY(scenario.zoneMax);
                const yBot = priceToY(scenario.zoneMin);
                const zoneColor =
                  scenario.correctSide === 'BUY'
                    ? 'rgba(16, 185, 129, 0.14)'
                    : 'rgba(244, 63, 94, 0.14)';
                const zoneStroke =
                  scenario.correctSide === 'BUY'
                    ? 'rgba(16, 185, 129, 0.45)'
                    : 'rgba(244, 63, 94, 0.45)';
                return (
                  <g>
                    <rect
                      x={padLeft}
                      y={yTop}
                      width={plotW}
                      height={Math.max(8, yBot - yTop)}
                      fill={zoneColor}
                      stroke={zoneStroke}
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={padLeft + 8}
                      y={yTop - 5}
                      fill={scenario.correctSide === 'BUY' ? '#34D399' : '#FB7185'}
                      fontSize="10"
                      fontWeight="600"
                    >
                      {scenario.zoneLabel}
                    </text>
                  </g>
                );
              })()}

              {(() => {
                const divX = padLeft + scenario.setupCandles.length * slotW;
                return (
                  <g>
                    <line
                      x1={divX}
                      y1={padTop}
                      x2={divX}
                      y2={svgHeight - padBottom}
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="1"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={divX}
                      y={padTop - 8}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                    >
                      {selectedSide ? `Your Pick: ${selectedSide}` : 'Your Decision Point'}
                    </text>
                  </g>
                );
              })()}

              {selectedSide !== null && activeStopPrice !== null && activeTargetPrice !== null && (
                <g>
                  <line
                    x1={padLeft + (scenario.setupCandles.length - 0.5) * slotW}
                    y1={priceToY(scenario.entryPrice)}
                    x2={svgWidth - padRight}
                    y2={priceToY(scenario.entryPrice)}
                    stroke="#E2E8F0"
                    strokeWidth="1.25"
                    strokeDasharray="5 3"
                  />
                  <text
                    x={svgWidth - padRight + 8}
                    y={priceToY(scenario.entryPrice) + 3}
                    fill="#E2E8F0"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    ENTRY
                  </text>

                  <line
                    x1={padLeft + (scenario.setupCandles.length - 0.5) * slotW}
                    y1={priceToY(activeStopPrice)}
                    x2={svgWidth - padRight}
                    y2={priceToY(activeStopPrice)}
                    stroke="#F43F5E"
                    strokeWidth="1.25"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={svgWidth - padRight + 8}
                    y={priceToY(activeStopPrice) + 3}
                    fill="#FB7185"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    SL -1%
                  </text>

                  <line
                    x1={padLeft + (scenario.setupCandles.length - 0.5) * slotW}
                    y1={priceToY(activeTargetPrice)}
                    x2={svgWidth - padRight}
                    y2={priceToY(activeTargetPrice)}
                    stroke="#10B981"
                    strokeWidth="1.25"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={svgWidth - padRight + 8}
                    y={priceToY(activeTargetPrice) + 3}
                    fill="#34D399"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    TARGET
                  </text>
                </g>
              )}

              {visibleCandles.map((c, idx) => {
                const centerX = padLeft + idx * slotW + slotW / 2;
                const bodyW = Math.max(10, Math.min(24, slotW * 0.54));
                const bullish = c.close >= c.open;
                const color = bullish ? '#10B981' : '#F43F5E';

                const yHigh = priceToY(c.high);
                const yLow = priceToY(c.low);
                const yOpen = priceToY(c.open);
                const yClose = priceToY(c.close);
                const bodyTop = Math.min(yOpen, yClose);
                const bodyH = Math.max(3, Math.abs(yClose - yOpen));
                const isRevealed = idx >= scenario.setupCandles.length;

                return (
                  <motion.g
                    key={`${scenario.id}_c_${idx}`}
                    initial={isRevealed ? { opacity: 0, y: 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                  >
                    <line
                      x1={centerX}
                      y1={yHigh}
                      x2={centerX}
                      y2={yLow}
                      stroke={color}
                      strokeWidth="2"
                    />
                    <rect
                      x={centerX - bodyW / 2}
                      y={bodyTop}
                      width={bodyW}
                      height={bodyH}
                      rx="2"
                      fill={color}
                    />
                    {c.label && (
                      <text
                        x={centerX}
                        y={svgHeight - 10}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="10"
                        fontWeight="600"
                      >
                        {c.label}
                      </text>
                    )}
                  </motion.g>
                );
              })}

              {(() => {
                const yNow = priceToY(currentLastPrice);
                return (
                  <g>
                    <line
                      x1={padLeft}
                      y1={yNow}
                      x2={svgWidth - padRight}
                      y2={yNow}
                      stroke="rgba(16,185,129,0.35)"
                      strokeWidth="1"
                    />
                    <rect
                      x={svgWidth - padRight + 2}
                      y={yNow - 9}
                      width={70}
                      height={18}
                      rx="4"
                      fill="#10B981"
                    />
                    <text
                      x={svgWidth - padRight + 37}
                      y={yNow + 4}
                      textAnchor="middle"
                      fill="#052E16"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {formatPrice(currentLastPrice)}
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>

          <div className="px-5 py-3 border-t border-white/10 bg-[#080D1A] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>Educational Market Simulation · Virtual Funds Only</span>
            <span className="font-mono text-slate-300 tabular-nums">
              {selectedSide === null
                ? 'Waiting for your Buy / Sell decision'
                : isAnimating
                  ? `Moving market (${revealStep}/${totalReveal} candles)...`
                  : 'Simulation replay finished'}
            </span>
          </div>
        </div>

        {/* Right Zone: Quiz Question & Feedback */}
        <div className="lg:col-span-5 bg-[#0B1222] border border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="space-y-2 border-b border-white/10 pb-4">
            <div className="text-xs font-medium text-emerald-400">
              {scenario.badge}
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
              {scenario.title}
            </h3>
            <p className="text-sm text-slate-200 leading-relaxed">
              {scenario.beginnerQuestion}
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#080D1A] border border-white/10 space-y-2">
            <div className="text-xs font-semibold text-white">What the Chart Shows</div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {scenario.simpleClue}
            </p>
          </div>

          {selectedSide === null && (
            <div>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {showHint ? 'Hide Beginner Clue' : 'Need a Beginner Clue?'}
              </button>
              {showHint && (
                <p className="mt-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 leading-relaxed">
                  {scenario.hintText}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-400">
              Choose Your Market Prediction to Move the Chart:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={selectedSide !== null}
                onClick={() => handleChooseSide('BUY')}
                className={`py-3.5 px-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                  selectedSide === 'BUY'
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : selectedSide !== null
                      ? 'bg-[#080D1A] border-white/10 text-slate-500 opacity-50 cursor-not-allowed'
                      : 'bg-emerald-600/15 hover:bg-emerald-600 border-emerald-500/45 text-emerald-200 hover:text-white'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">BUY (Rise)</div>
                  <div className="text-[11px] opacity-85">Expect price upward</div>
                </div>
                <ArrowUpRight className="w-5 h-5 shrink-0" />
              </button>

              <button
                type="button"
                disabled={selectedSide !== null}
                onClick={() => handleChooseSide('SELL')}
                className={`py-3.5 px-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                  selectedSide === 'SELL'
                    ? 'bg-rose-600 border-rose-400 text-white'
                    : selectedSide !== null
                      ? 'bg-[#080D1A] border-white/10 text-slate-500 opacity-50 cursor-not-allowed'
                      : 'bg-rose-600/15 hover:bg-rose-600 border-rose-500/45 text-rose-200 hover:text-white'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">SELL (Drop)</div>
                  <div className="text-[11px] opacity-85">Expect price downward</div>
                </div>
                <ArrowDownRight className="w-5 h-5 shrink-0" />
              </button>
            </div>
          </div>

          {selectedSide !== null && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`p-4 rounded-xl border space-y-3 ${
                isRoundComplete
                  ? matchedRound
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : 'bg-amber-500/10 border-amber-500/35'
                  : 'bg-[#080D1A] border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  {matchedRound ? (
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-amber-300" />
                  )}
                  <span>
                    {isAnimating
                      ? 'Simulating Next Market Candles...'
                      : matchedRound
                        ? `Structured Read · +${formatInr(REWARD_PER_WIN_INR)} Virtual Gain`
                        : `Risk Protected · -${formatInr(RISK_PER_ROUND_INR)} Virtual Stop`}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-300">
                  Picked {selectedSide}
                </span>
              </div>

              {isRoundComplete && (
                <>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {matchedRound
                      ? scenario.correctExplanation
                      : scenario.oppositeExplanation}
                  </p>
                  <div className="text-[11px] font-mono text-emerald-300">
                    {scenario.stageRecommendationLabel}
                  </div>
                  <div className="pt-2 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleReplayRound}
                      className="px-3.5 py-2 rounded-lg border border-white/15 hover:bg-white/5 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Try Again
                    </button>
                    {scenarioIdx < SIMULATION_SCENARIOS.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => handleSelectScenario(scenarioIdx + 1)}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                      >
                        Next Scenario (0{scenarioIdx + 2})
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onExploreStage(scenario.stageRecommendationId)}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                      >
                        Ready to Learn? View Stages
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Compact Beginner Confidence Strip (Visible inside Home embed as well) */}
      {embedded && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
          <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
              <Compass className="w-4 h-4" />
              <span>01. Zero Experience Required</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Stage 1 begins from how simple green and red candles work, so total beginners learn step by step without jargon.
            </p>
          </div>
          <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>02. Stop Loss Discipline First</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Even a wrong guess loses only a controlled -1% step when you understand fixed Stop Loss boundaries—never gamble blindly.
            </p>
          </div>
          <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>03. Ready to Study Real Charts?</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {completedRoundsCount > 0
                  ? `Session: ${winsCount}/${completedRoundsCount} structured reads (${formatInr(virtualBalance)}). Zero promises—pure chart education.`
                  : 'Zero profit guarantees or fake tips—just calm, structured market education starting at ₹299.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onExploreStage('starter')}
              className="self-start text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5"
            >
              Start Stage 1 Curriculum
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
