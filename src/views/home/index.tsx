// Next, React
import React, { FC, useEffect, useRef, useState } from 'react';

// ❌ DO NOT EDIT ANYTHING ABOVE THIS LINE

export const HomeView: FC = () => {
  return (
    <div className="w-full min-h-screen bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 text-white flex items-center justify-center py-4 sm:py-6">
      <div className="w-full max-w-md sm:max-w-lg md:max-w-xl mx-auto">
        <GameSandbox />
      </div>
    </div>
  );
};


const GameSandbox: FC = () => {
  // ========================
  // GAME STATES
  // ========================
  type GameState = 'idle' | 'running' | 'evaluating' | 'failed' | 'cashed_out' | 'jackpot_win' | 'cashout_decision';
  
  type Timer = {
    id: number;
    time: number;
    speed: number;
    startTime: number;
    isRunning: boolean;
    stoppedAt: number | null;
  };

  const [gameState, setGameState] = useState<GameState>('idle');
  const [stakeInput, setStakeInput] = useState<string>('10');
  const [selectedMultiplier, setSelectedMultiplier] = useState<number>(1.5);
  const [stake, setStake] = useState<number>(0);
  const [timers, setTimers] = useState<Timer[]>([]);
  const [wins, setWins] = useState<number>(0);
  const [requiredWins, setRequiredWins] = useState<number>(5);
  const [roundResult, setRoundResult] = useState<string>('');
  const [shake, setShake] = useState<boolean>(false);
  const [showInfo, setShowInfo] = useState<boolean>(false);
  const [balance, setBalance] = useState<number>(Math.floor(Math.random() * 101) + 100);
  const [isEarlyCashout, setIsEarlyCashout] = useState<boolean>(false);
  const [stopTimes, setStopTimes] = useState<number[]>([]);
  const TIME_WINDOW = 0.5; // 500ms for simultaneous stops
  const timersRef = useRef<Timer[]>([]);

  // ========================
  // MULTIPLIER TO WINS MAPPING
  // ========================
  const getRequiredWins = (multiplier: number): number => {
    if (multiplier === 1.5) return 5;
    if (multiplier === 2) return 10;
    if (multiplier === 5) return 15;
    if (multiplier === 10) return 20;
    return 5;
  };

  // ========================
  // CASHOUT CALCULATION
  // ========================
  const getCashoutInfo = (multiplier: number): { minWins: number; cashoutMultiplier: number } => {
    if (multiplier === 1.5) return { minWins: 3, cashoutMultiplier: 1 };
    if (multiplier === 2) return { minWins: 5, cashoutMultiplier: 1 };
    if (multiplier === 5) return { minWins: 8, cashoutMultiplier: 2.5 };
    if (multiplier === 10) return { minWins: 10, cashoutMultiplier: 5 };
    return { minWins: 3, cashoutMultiplier: 1 };
  };

  const canCashout = (): boolean => {
    const { minWins } = getCashoutInfo(selectedMultiplier);
    return wins >= minWins && wins < requiredWins;
  };

  const reachedCashoutThreshold = (newWins: number): boolean => {
    const { minWins } = getCashoutInfo(selectedMultiplier);
    return newWins === minWins;
  };

  const getCashoutReward = (): number => {
    const { cashoutMultiplier } = getCashoutInfo(selectedMultiplier);
    return stake * cashoutMultiplier;
  };

  // ========================
  // DIFFICULTY SCALING (increases timers and speed with wins)
  // ========================
  const getDifficulty = (currentWins: number, required: number): { numTimers: number; baseSpeed: number } => {
    const progress = currentWins / required;
    if (progress >= 0.7) return { numTimers: 3, baseSpeed: 1.5 };
    if (progress >= 0.4) return { numTimers: 3, baseSpeed: 1.2 };
    if (progress >= 0.2) return { numTimers: 2, baseSpeed: 1.2 };
    return { numTimers: 2, baseSpeed: 1.0 };
  };

  // ========================
  // INITIALIZE TIMERS
  // ========================
  const initializeTimers = (count: number, baseSpeed: number): Timer[] => {
    const configs = [
      { startTime: 3.0, speed: 1.0 * baseSpeed },
      { startTime: 2.5, speed: 1.2 * baseSpeed },
      { startTime: 2.0, speed: 1.5 * baseSpeed }
    ];
    
    return Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      time: configs[i].startTime,
      speed: configs[i].speed,
      startTime: configs[i].startTime,
      isRunning: false,
      stoppedAt: null
    }));
  };

  // ========================
  // TIMER LOGIC - Multiple timers running simultaneously
  // ========================
  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  useEffect(() => {
    const anyRunning = timers.some(t => t.isRunning);
    if (!anyRunning) return;

    const interval = setInterval(() => {
      setTimers(prev => {
        const updated = prev.map(timer => {
          if (!timer.isRunning || timer.stoppedAt !== null) return timer;
          
          const newTime = Math.max(0, timer.time - (0.01 * timer.speed));
          
          if (newTime === 0) {
            // Timer hit 0 - game over
            setShake(true);
            setGameState('failed');
            setTimeout(() => setShake(false), 500);
            return { ...timer, time: 0, isRunning: false };
          }
          
          return { ...timer, time: newTime };
        });
        timersRef.current = updated;
        return updated;
      });
    }, 10);

    return () => clearInterval(interval);
  }, [timers]);

  // ========================
  // PRECISION EVALUATION & SCORING
  // ========================
  const evaluatePrecision = (time: number): { result: string; isSuccess: boolean; isJackpot: boolean } => {
    if (time === 0) return { result: 'FAIL', isSuccess: false, isJackpot: false };
    if (time >= 0.095 && time <= 0.105) return { result: 'JACKPOT', isSuccess: true, isJackpot: true };
    if (time >= 0.01 && time < 0.10) return { result: 'PERFECT', isSuccess: true, isJackpot: false };
    if (time > 0.10 && time <= 0.20) return { result: 'PERFECT', isSuccess: true, isJackpot: false };
    return { result: 'MISS', isSuccess: false, isJackpot: false };
  };

  const checkSimultaneous = (times: number[]): boolean => {
    if (times.length < 2) return false;
    const sorted = [...times].sort((a, b) => a - b);
    return (sorted[sorted.length - 1] - sorted[0]) <= TIME_WINDOW;
  };

  const calculateScore = (stoppedTimers: Timer[]): { points: number; message: string; isJackpot: boolean } => {
    if (stoppedTimers.length === 0) {
      return { points: 0, message: 'MISS', isJackpot: false };
    }

    const evaluations = stoppedTimers.map(t => ({
      time: t.stoppedAt!,
      ...evaluatePrecision(t.stoppedAt!)
    }));

    const perfectStops = evaluations.filter(e => e.isSuccess);
    const jackpots = evaluations.filter(e => e.isJackpot);
    const allTimes = evaluations.map(e => e.time);

    // Check for jackpot - at least one timer at 0.10
    if (jackpots.length > 0) {
      // If all timers are jackpot and simultaneous, it's a perfect jackpot
      if (jackpots.length === stoppedTimers.length && checkSimultaneous(allTimes)) {
        return { points: requiredWins, message: '🎯 PERFECT JACKPOT! ALL AT 0.10!', isJackpot: true };
      }
      // Single jackpot still wins
      return { points: requiredWins, message: '🎯 JACKPOT!', isJackpot: true };
    }

    // Check if all perfect stops are simultaneous
    if (perfectStops.length > 0) {
      const perfectTimes = perfectStops.map(e => e.time);
      const isSimultaneous = checkSimultaneous(perfectTimes);
      
      if (isSimultaneous) {
        // All perfect stops happened simultaneously
        if (perfectStops.length === stoppedTimers.length) {
          // All timers perfect and simultaneous
          const bonus = perfectStops.length === 3 ? 6 : perfectStops.length === 2 ? 3 : 1;
          const messages = {
            3: `🔥 TRIPLE PERFECT! +${bonus}`,
            2: `⚡ DOUBLE PERFECT! +${bonus}`,
            1: `✓ PERFECT! +1`
          };
          return { points: bonus, message: messages[perfectStops.length as 1 | 2 | 3], isJackpot: false };
        } else {
          // Some perfect, some not, but perfect ones are simultaneous
          return { points: perfectStops.length, message: `PERFECT x${perfectStops.length} (simultaneous) (+${perfectStops.length})`, isJackpot: false };
        }
      } else {
        // Perfect stops but not simultaneous - count individually
        return { points: perfectStops.length, message: `PERFECT x${perfectStops.length} (+${perfectStops.length})`, isJackpot: false };
      }
    }

    return { points: 0, message: 'MISS', isJackpot: false };
  };

  // ========================
  // GAME ACTIONS
  // ========================
  const startGame = () => {
    const stakeValue = parseInt(stakeInput) || 10;
    if (stakeValue < 1 || stakeValue > balance) return;
    
    const required = getRequiredWins(selectedMultiplier);
    setRequiredWins(required);
    setStake(stakeValue);
    setBalance(prev => prev - stakeValue);
    setWins(0);
    startRound(0);
  };

  const startRound = (currentWins: number) => {
    setRoundResult('');
    setStopTimes([]);
    setGameState('running');
    
    const { numTimers, baseSpeed } = getDifficulty(currentWins, requiredWins);
    const newTimers = initializeTimers(numTimers, baseSpeed);
    
    setTimers(newTimers);
    timersRef.current = newTimers;
    
    // Start timers with slight delay for animation
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTimers(prev => {
          const started = prev.map(t => ({ ...t, isRunning: true }));
          timersRef.current = started;
          return started;
        });
      });
    });
  };

  const stopAllTimers = () => {
    if (gameState !== 'running') return;
    
    // Capture actual stop times from ref (most current values)
    const currentTimers = timersRef.current.length > 0 ? timersRef.current : timers;
    const stopTimeMap = new Map<number, number>();
    
    // Create a map of timer ID to current time
    currentTimers.forEach(timer => {
      if (timer.isRunning && timer.stoppedAt === null) {
        stopTimeMap.set(timer.id, timer.time);
      }
    });
    
    // Stop all running timers and record stop times
    setTimers(prev => prev.map(timer => {
      if (!timer.isRunning || timer.stoppedAt !== null) return timer;
      const stopTime = stopTimeMap.get(timer.id) ?? timer.time;
      return {
        ...timer,
        isRunning: false,
        stoppedAt: stopTime
      };
    }));
    
    // Store stop times for evaluation (in order of timer IDs)
    const capturedStopTimes = Array.from(stopTimeMap.values());
    setStopTimes(capturedStopTimes);
    setGameState('evaluating');
    
    // Evaluate after brief delay to allow UI update
    setTimeout(() => {
      evaluateRound(capturedStopTimes);
    }, 300);
  };

  const evaluateRound = (capturedTimes?: number[]) => {
    // Use a small delay to ensure state is updated, then evaluate
    setTimeout(() => {
      // Get current timers from ref (most up-to-date)
      const currentTimers = timersRef.current.length > 0 ? timersRef.current : timers;
      const stoppedTimers = currentTimers.filter(t => t.stoppedAt !== null);
      
      if (stoppedTimers.length === 0) {
        setTimeout(() => startRound(wins), 1200);
        return;
      }
      
      // Use captured times if provided for accurate evaluation
      let timersToEvaluate = stoppedTimers;
      if (capturedTimes && capturedTimes.length === stoppedTimers.length) {
        timersToEvaluate = stoppedTimers.map((timer, idx) => ({
          ...timer,
          stoppedAt: capturedTimes[idx] ?? timer.stoppedAt
        }));
      }
      
      // Check if any timer hit 0
      if (timersToEvaluate.some(t => (t.stoppedAt ?? 0) <= 0.001)) {
        setRoundResult('💀 GAME OVER');
        setShake(true);
        setGameState('failed');
        setTimeout(() => setShake(false), 500);
        return;
      }
      
      const { points, message, isJackpot } = calculateScore(timersToEvaluate);
      setRoundResult(message);
      
      if (isJackpot) {
        // Instant win
        const reward = stake * selectedMultiplier;
        setBalance(prev => prev + reward);
        setTimeout(() => {
          setGameState('jackpot_win');
        }, 1500);
        return;
      }
      
      if (points > 0) {
        const newWins = wins + points;
        setWins(newWins);
        
        // Check if won
        if (newWins >= requiredWins) {
          const reward = stake * selectedMultiplier;
          setBalance(prev => prev + reward);
          setIsEarlyCashout(false);
          setTimeout(() => {
            setGameState('cashed_out');
          }, 1500);
        } else if (reachedCashoutThreshold(newWins)) {
          // Reached cashout threshold
          setTimeout(() => {
            setGameState('cashout_decision');
          }, 1500);
        } else {
          // Continue to next round
          setTimeout(() => {
            startRound(newWins);
          }, 1200);
        }
      } else {
        // Miss - continue
        setTimeout(() => {
          startRound(wins);
        }, 1200);
      }
    }, 50); // Small delay to ensure state update
  };

  const handleCashout = () => {
    const cashoutReward = getCashoutReward();
    setBalance(prev => prev + cashoutReward);
    setIsEarlyCashout(true);
    setGameState('cashed_out');
  };

  const handleRiskIt = () => {
    setGameState('running');
    startRound(wins);
  };

  const restart = () => {
    setGameState('idle');
    setWins(0);
    setTimers([]);
    timersRef.current = [];
    setRoundResult('');
    setStopTimes([]);
    setStake(0);
    setRequiredWins(5);
    setIsEarlyCashout(false);
    if (balance < 10) {
      setBalance(Math.floor(Math.random() * 101) + 100);
    }
  };

  // ========================
  // RENDER
  // ========================
  const progressPercent = (wins / requiredWins) * 100;
  const currentReward = stake * selectedMultiplier;
  const { numTimers: displayNumTimers, baseSpeed: displaySpeed } = getDifficulty(wins, requiredWins);

  return (
    <div className="w-full relative">
      
      {/* INFO MODAL */}
      {showInfo && (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-2 sm:p-3 overflow-y-auto">
          <div className="bg-slate-800 rounded-lg sm:rounded-xl w-full max-w-md max-h-[90vh] sm:max-h-full overflow-y-auto border-2 border-slate-600 shadow-2xl">
            <div className="bg-purple-600 p-2 sm:p-3 rounded-t-lg sm:rounded-t-xl flex items-center justify-between sticky top-0 z-10">
              <h2 className="text-sm sm:text-base font-bold text-white">📖 How to Play</h2>
              <button
                onClick={() => setShowInfo(false)}
                className="text-white text-lg sm:text-xl font-bold hover:text-red-300 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-2 sm:p-3 space-y-2 sm:space-y-3 text-[11px] sm:text-xs">
              <div className="bg-purple-900 p-1.5 sm:p-2 rounded-lg border border-purple-600">
                <h3 className="text-yellow-400 font-bold text-[11px] sm:text-xs mb-0.5 sm:mb-1">🎯 OBJECTIVE</h3>
                <p className="text-white text-[11px] sm:text-xs leading-snug">
                  Stop 2-3 timers simultaneously in PERFECT zones to score big! Hit all timers at exact 0.10 for JACKPOT instant win!
                </p>
              </div>

              <div className="bg-slate-700 p-1.5 sm:p-2 rounded-lg border border-slate-600">
                <h3 className="text-cyan-400 font-bold text-[11px] sm:text-xs mb-0.5 sm:mb-1">🕹️ HOW TO PLAY</h3>
                <ol className="text-white text-[11px] sm:text-xs space-y-0.5 sm:space-y-1 list-decimal list-inside leading-relaxed">
                  <li>Select multiplier and enter stake</li>
                  <li>Watch multiple timers count down simultaneously</li>
                  <li>Tap STOP ALL when timers align in PERFECT zones</li>
                  <li>Stop within 0.5s window for simultaneous bonus!</li>
                  <li>Triple Perfect = +6 points, Double Perfect = +3 points</li>
                  <li>Reach required wins to get your reward!</li>
                </ol>
              </div>

              <div className="bg-orange-900 p-1.5 sm:p-2 rounded-lg border border-orange-600">
                <h3 className="text-orange-300 font-bold text-[11px] sm:text-xs mb-0.5 sm:mb-1">🔥 SCORING SYSTEM</h3>
                <div className="space-y-0.5 text-[11px] sm:text-xs text-white">
                  <p>🎯 JACKPOT (0.10) = Instant Win!</p>
                  <p>🔥 Triple Perfect (simultaneous) = +6 points</p>
                  <p>⚡ Double Perfect (simultaneous) = +3 points</p>
                  <p>✓ Single Perfect = +1 point</p>
                  <p>❌ MISS = 0 points (continue playing)</p>
                  <p className="text-red-300 font-bold">💀 Any timer hits 0.00 = Game Over</p>
                </div>
              </div>

              <div className="bg-slate-800 p-1.5 sm:p-2 rounded-lg border border-slate-600">
                <h3 className="text-pink-400 font-bold text-[11px] sm:text-xs mb-0.5 sm:mb-1">⏱️ PERFECT ZONES</h3>
                <div className="space-y-0.5 text-[11px] sm:text-xs">
                  <p className="text-yellow-300">🎯 0.10 = JACKPOT</p>
                  <p className="text-green-300">🟢 0.01-0.09 = PERFECT</p>
                  <p className="text-blue-300">🔵 0.11-0.20 = PERFECT</p>
                  <p className="text-slate-300">⚪ Beyond 0.20 = MISS</p>
                </div>
              </div>

              <div className="bg-yellow-900 p-1.5 sm:p-2 rounded-lg border border-yellow-600">
                <h3 className="text-yellow-300 font-bold text-[11px] sm:text-xs mb-0.5 sm:mb-1">📊 DIFFICULTY</h3>
                <p className="text-white text-[11px] sm:text-xs leading-snug">
                  Game gets harder as you progress: more timers (2→3) and faster speeds (1.0×→1.5×)!
                </p>
              </div>

              <div className="bg-green-900 p-1.5 sm:p-2 rounded-lg border border-green-600">
                <h3 className="text-green-300 font-bold text-[11px] sm:text-xs mb-0.5 sm:mb-1">💰 CASHOUT / RISK IT</h3>
                <p className="text-white text-[11px] sm:text-xs leading-snug mb-0.5 sm:mb-1">
                  When you reach the minimum wins for cashout, choose:
                </p>
                <ul className="text-white text-[11px] sm:text-xs space-y-0.5 list-disc list-inside leading-relaxed">
                  <li><span className="font-bold text-green-300">CASHOUT:</span> Take cashout reward now (safer)</li>
                  <li><span className="font-bold text-yellow-300">RISK IT:</span> Continue for full reward (riskier)</li>
                </ul>
              </div>

              <button
                onClick={() => setShowInfo(false)}
                className="w-full py-1.5 sm:py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold rounded-lg transition-colors"
              >
                Got It! 🎮
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className={`bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800 rounded-2xl sm:rounded-3xl border-2 border-slate-700/50 shadow-2xl overflow-hidden ${shake ? 'animate-pulse' : ''}`}>
        
        {/* HEADER */}
        <div className="bg-gradient-to-r from-purple-600/20 via-blue-600/20 to-purple-600/20 border-b-2 border-slate-600/50 px-3 sm:px-4 md:px-5 py-3 sm:py-4 text-center backdrop-blur-sm">
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-extrabold text-white drop-shadow-lg bg-gradient-to-r from-yellow-400 via-white to-yellow-400 bg-clip-text text-transparent">
              ⚡ PRECISION RUSH
            </h1>
            <button
              onClick={() => setShowInfo(true)}
              className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 bg-slate-700/80 hover:bg-slate-600 rounded-full flex items-center justify-center text-xs sm:text-sm md:text-base transition-all hover:scale-110 shadow-lg flex-shrink-0 border border-slate-600"
              title="How to Play"
            >
              ℹ️
            </button>
          </div>
          <p className="text-xs sm:text-sm md:text-base text-slate-300 mt-2 font-medium">Stop all timers simultaneously • 0.00 = Game Over</p>
        </div>

        {/* CONTENT */}
        <div className="p-3 sm:p-4 md:p-5 lg:p-6">
          <div className="space-y-3 sm:space-y-4 md:space-y-5">
          
          {/* IDLE STATE */}
          {gameState === 'idle' && (
            <>
              <div className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-4 sm:p-5 rounded-xl border-2 border-slate-600/50 shadow-xl backdrop-blur-sm">
                <label className="block text-white text-sm sm:text-base md:text-lg font-bold mb-3 sm:mb-4 text-center">
                  🎯 Multiplier
                </label>
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  {[1.5, 2, 5, 10].map((mult) => (
                    <button
                      key={mult}
                      onClick={() => {
                        setSelectedMultiplier(mult);
                        setRequiredWins(getRequiredWins(mult));
                      }}
                      className={`py-3 sm:py-3.5 md:py-4 text-white text-sm sm:text-base md:text-lg font-bold rounded-xl transition-all transform hover:scale-105 active:scale-95 ${
                        selectedMultiplier === mult
                          ? 'bg-gradient-to-br from-yellow-500 to-yellow-600 border-2 border-yellow-400 shadow-lg shadow-yellow-500/50 ring-2 ring-yellow-400/30'
                          : 'bg-slate-700/80 hover:bg-slate-600 border-2 border-slate-600 shadow-md'
                      }`}
                    >
                      {mult}× ({getRequiredWins(mult)} wins)
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-4 sm:p-5 rounded-xl border-2 border-slate-600/50 shadow-xl backdrop-blur-sm">
                <label className="block text-white text-sm sm:text-base md:text-lg font-bold mb-3 sm:mb-4 text-center">
                  💰 Enter Stake
                </label>
                <div className="flex justify-center">
                  <input
                    type="number"
                    value={stakeInput}
                    onChange={(e) => setStakeInput(e.target.value)}
                    className="w-32 sm:w-40 md:w-48 px-4 sm:px-5 py-3 sm:py-3.5 text-xl sm:text-2xl md:text-3xl font-bold text-center bg-slate-900/80 text-yellow-400 border-2 border-slate-600 rounded-xl focus:outline-none focus:border-yellow-500 focus:ring-4 focus:ring-yellow-500/30 shadow-lg"
                    placeholder="10"
                    min="1"
                    max={balance}
                  />
                </div>
                <div className="flex justify-center gap-2 sm:gap-3 mt-3 sm:mt-4">
                  {[5, 10, 25, 50].map((amount) => (
                    <button
                      key={amount}
                      onClick={() => setStakeInput(amount.toString())}
                      disabled={amount > balance}
                      className={`px-4 sm:px-5 md:px-6 py-2 sm:py-2.5 text-white text-xs sm:text-sm md:text-base font-bold rounded-lg transition-all transform hover:scale-105 active:scale-95 ${
                        amount > balance 
                          ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed border border-slate-600' 
                          : stakeInput === amount.toString()
                          ? 'bg-gradient-to-br from-blue-500 to-blue-600 border-2 border-blue-400 shadow-lg shadow-blue-500/50 ring-2 ring-blue-400/30'
                          : 'bg-gradient-to-br from-blue-600/80 to-blue-700/80 hover:from-blue-500 hover:to-blue-600 border-2 border-blue-500/50 shadow-md'
                      }`}
                    >
                      {amount}
                    </button>
                  ))}
                </div>
                <div className="mt-4 sm:mt-5 p-3 sm:p-4 bg-slate-900/50 rounded-lg border border-slate-700">
                  <p className="text-center text-sm sm:text-base md:text-lg text-slate-200 font-semibold">
                    Potential Win: <span className="text-yellow-400 font-bold text-lg sm:text-xl">{parseInt(stakeInput) * selectedMultiplier || 0}</span> 🪙
                  </p>
                  <p className="text-center text-xs sm:text-sm text-slate-300 mt-1">
                    Balance: <span className="text-green-400 font-bold">{balance}</span> 🪙
                  </p>
                </div>
              </div>

              <button
                onClick={startGame}
                disabled={parseInt(stakeInput) > balance || parseInt(stakeInput) < 1}
                className={`w-full py-4 sm:py-5 text-white text-base sm:text-lg md:text-xl font-extrabold rounded-xl transition-all transform hover:scale-105 active:scale-95 shadow-2xl ${
                  parseInt(stakeInput) > balance || parseInt(stakeInput) < 1
                    ? 'bg-slate-700/50 text-slate-400 cursor-not-allowed border-2 border-slate-600'
                    : 'bg-gradient-to-r from-green-500 via-green-600 to-green-500 hover:from-green-400 hover:via-green-500 hover:to-green-400 shadow-green-500/50 border-2 border-green-400 ring-4 ring-green-400/20'
                }`}
              >
                🚀 START GAME
              </button>
            </>
          )}

          {/* RUNNING / EVALUATING STATE */}
          {(gameState === 'running' || gameState === 'evaluating') && (
            <>
              {/* Stats Row */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="bg-gradient-to-br from-purple-600/90 to-purple-700/90 px-3 sm:px-4 py-3 sm:py-4 rounded-xl border-2 border-purple-500/50 text-center shadow-lg backdrop-blur-sm">
                  <p className="text-[10px] sm:text-xs text-purple-100 font-semibold mb-1">Stake</p>
                  <p className="text-sm sm:text-base md:text-lg font-bold text-white">{stake} 🪙</p>
                </div>
                <div className="bg-gradient-to-br from-orange-500/90 to-orange-600/90 px-3 sm:px-4 py-3 sm:py-4 rounded-xl border-2 border-orange-400/50 text-center shadow-lg backdrop-blur-sm">
                  <p className="text-[10px] sm:text-xs text-orange-100 font-semibold mb-1">Multi</p>
                  <p className="text-sm sm:text-base md:text-lg font-bold text-white">{selectedMultiplier}×</p>
                </div>
                <div className="bg-gradient-to-br from-green-500/90 to-green-600/90 px-3 sm:px-4 py-3 sm:py-4 rounded-xl border-2 border-green-400/50 text-center shadow-lg backdrop-blur-sm">
                  <p className="text-[10px] sm:text-xs text-green-100 font-semibold mb-1">Win</p>
                  <p className="text-sm sm:text-base md:text-lg font-bold text-white">{Math.floor(currentReward)} 🪙</p>
                </div>
              </div>

              {/* Wins & Difficulty */}
              <div className={`grid gap-2 sm:gap-3 ${canCashout() ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <div className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 px-3 sm:px-4 py-3 sm:py-4 rounded-xl border-2 border-slate-600/50 text-center shadow-lg backdrop-blur-sm">
                  <p className="text-[10px] sm:text-xs text-slate-300 font-semibold mb-1">Wins</p>
                  <p className="text-sm sm:text-base md:text-lg font-bold text-blue-400">{wins}/{requiredWins}</p>
                </div>
                <div className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 px-3 sm:px-4 py-3 sm:py-4 rounded-xl border-2 border-slate-600/50 text-center shadow-lg backdrop-blur-sm">
                  <p className="text-[10px] sm:text-xs text-slate-300 font-semibold mb-1">Timers</p>
                  <p className="text-sm sm:text-base md:text-lg font-bold text-yellow-400">{displayNumTimers} × {displaySpeed.toFixed(1)}×</p>
                </div>
                {canCashout() && (
                  <div className="bg-gradient-to-br from-green-700/90 to-green-800/90 px-3 sm:px-4 py-3 sm:py-4 rounded-xl border-2 border-green-500/50 text-center shadow-lg backdrop-blur-sm ring-2 ring-green-400/30">
                    <p className="text-[10px] sm:text-xs text-green-200 font-semibold mb-1">Cashout</p>
                    <p className="text-sm sm:text-base md:text-lg font-bold text-green-300">{getCashoutInfo(selectedMultiplier).cashoutMultiplier}×</p>
                  </div>
                )}
              </div>

              {/* Progress Bar */}
              <div className="bg-slate-800/90 p-3 sm:p-4 rounded-xl border-2 border-slate-600/50 shadow-lg backdrop-blur-sm">
                <div className="w-full bg-slate-700/80 rounded-full h-3 sm:h-4 overflow-hidden shadow-inner">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 via-blue-600 to-blue-500 rounded-full transition-all duration-500 shadow-lg"
                    style={{ width: `${Math.min(progressPercent, 100)}%` }}
                  />
                </div>
                <p className="text-center text-xs sm:text-sm text-slate-300 mt-2 font-semibold">
                  Progress: {wins}/{requiredWins} wins
                </p>
              </div>

              {/* Multiple Timers Display */}
              <div className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-4 sm:p-5 md:p-6 rounded-2xl border-2 border-slate-600/50 shadow-2xl backdrop-blur-sm">
                <div className="flex justify-center items-center gap-4 sm:gap-5 md:gap-6 lg:gap-8 py-3 sm:py-4">
                  {timers.map((timer, idx) => {
                    const isInPerfectZone = timer.stoppedAt !== null 
                      ? (timer.stoppedAt >= 0.01 && timer.stoppedAt <= 0.20)
                      : (timer.time >= 0.01 && timer.time <= 0.20);
                    const isInJackpotZone = timer.stoppedAt !== null
                      ? (timer.stoppedAt >= 0.095 && timer.stoppedAt <= 0.105)
                      : (timer.time >= 0.095 && timer.time <= 0.105);
                    const isInMissZone = timer.stoppedAt !== null
                      ? (timer.stoppedAt > 0.20 || timer.stoppedAt < 0.01)
                      : (timer.time > 0.20 || timer.time < 0.01);
                    const isDangerZone = timer.time > 0 && timer.time <= 0.30 && !isInPerfectZone && !isInJackpotZone;
                    
                    return (
                      <div key={timer.id} className="relative w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 flex items-center justify-center">
                        {/* Background glow effect for perfect/jackpot zones */}
                        {(isInPerfectZone || isInJackpotZone) && timer.isRunning && (
                          <div className={`absolute inset-0 rounded-full ${
                            isInJackpotZone 
                              ? 'bg-yellow-400/20 animate-pulse' 
                              : 'bg-green-400/20 animate-pulse'
                          } blur-xl`} />
                        )}
                        
                        {/* Outer Circle with zone indicators */}
                        <svg className="transform -rotate-90 w-full h-full absolute inset-0" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
                          {/* Background track */}
                          <circle
                            cx="50"
                            cy="50"
                            r="42"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            className="text-slate-700/50"
                          />
                          
                          {/* Perfect zone indicator (0.01-0.20) */}
                          {timer.isRunning && (
                            <>
                              <circle
                                cx="50"
                                cy="50"
                                r="42"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeDasharray={`${2 * Math.PI * 42 * 0.19 / timer.startTime} ${2 * Math.PI * 42}`}
                                className="text-green-400/30"
                                style={{
                                  strokeDashoffset: `${2 * Math.PI * 42 * (1 - (0.20 / timer.startTime))}`
                                }}
                              />
                              {/* Jackpot zone indicator (0.095-0.105) */}
                              <circle
                                cx="50"
                                cy="50"
                                r="42"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeDasharray={`${2 * Math.PI * 42 * 0.01 / timer.startTime} ${2 * Math.PI * 42}`}
                                className="text-yellow-400/50"
                                style={{
                                  strokeDashoffset: `${2 * Math.PI * 42 * (1 - (0.105 / timer.startTime))}`
                                }}
                              />
                            </>
                          )}
                          
                          {/* Progress circle */}
                          <circle
                            cx="50"
                            cy="50"
                            r="42"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="4"
                            strokeLinecap="round"
                            className={`transition-colors duration-200 ${
                              timer.stoppedAt !== null ? (
                                timer.stoppedAt >= 0.095 && timer.stoppedAt <= 0.105 ? 'text-yellow-400' :
                                timer.stoppedAt >= 0.01 && timer.stoppedAt <= 0.20 ? 'text-green-400' : 'text-red-400'
                              ) : (
                                isInJackpotZone ? 'text-yellow-400' :
                                isInPerfectZone ? 'text-green-400' :
                                isDangerZone ? 'text-orange-400' :
                                timer.time > 0.20 ? 'text-slate-400' :
                                timer.time > 0 ? 'text-red-400' : 'text-red-600'
                              )
                            }`}
                            style={{
                              strokeDasharray: `${2 * Math.PI * 42}`,
                              strokeDashoffset: `${2 * Math.PI * 42 * (1 - (timer.time / timer.startTime))}`,
                              transition: timer.isRunning && timer.time < timer.startTime ? 'stroke-dashoffset 0.1s linear, stroke 0.2s ease' : 'stroke-dashoffset 0s, stroke 0.2s ease',
                              filter: (isInPerfectZone || isInJackpotZone) && timer.isRunning ? 'drop-shadow(0 0 8px currentColor)' : 'none'
                            }}
                          />
                        </svg>
                        
                        {/* Timer Info */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
                          <p className={`text-sm sm:text-base md:text-lg font-extrabold drop-shadow-lg transition-colors duration-200 ${
                            timer.stoppedAt !== null ? (
                              timer.stoppedAt >= 0.095 && timer.stoppedAt <= 0.105 ? 'text-yellow-300' :
                              timer.stoppedAt >= 0.01 && timer.stoppedAt <= 0.20 ? 'text-green-300' : 'text-red-300'
                            ) : (
                              isInJackpotZone ? 'text-yellow-300' :
                              isInPerfectZone ? 'text-green-300' :
                              isDangerZone ? 'text-orange-300' :
                              timer.time > 0.20 ? 'text-slate-300' :
                              timer.time > 0 ? 'text-red-300' : 'text-red-500'
                            )
                          }`}>
                            {timer.time.toFixed(2)}
                          </p>
                          <p className="text-[9px] sm:text-[10px] md:text-xs text-slate-400 font-semibold mt-0.5 sm:mt-1">
                            Timer {timer.id} • {timer.speed.toFixed(1)}×
                          </p>
                          {timer.stoppedAt !== null && (
                            <p className={`text-[8px] sm:text-[9px] md:text-[10px] font-bold mt-0.5 ${
                              timer.stoppedAt >= 0.095 && timer.stoppedAt <= 0.105 ? 'text-yellow-400' :
                              timer.stoppedAt >= 0.01 && timer.stoppedAt <= 0.20 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {timer.stoppedAt >= 0.095 && timer.stoppedAt <= 0.105 ? '🎯 JACKPOT' :
                               timer.stoppedAt >= 0.01 && timer.stoppedAt <= 0.20 ? '✓ PERFECT' : '✗ MISS'}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                
                {/* Zone Legend */}
                {gameState === 'running' && (
                  <div className="mt-3 sm:mt-4 flex flex-wrap justify-center gap-2 sm:gap-3 text-[9px] sm:text-[10px] md:text-xs">
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-yellow-400"></div>
                      <span className="text-yellow-300">0.10 = JACKPOT</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-green-400"></div>
                      <span className="text-green-300">0.01-0.20 = PERFECT</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-red-400"></div>
                      <span className="text-red-300">0.00 = GAME OVER</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Result Display */}
              {roundResult && gameState === 'evaluating' && (
                <div className="text-center py-3 sm:py-4">
                  <div className={`inline-block px-4 sm:px-6 py-3 sm:py-4 rounded-xl border-2 shadow-lg ${
                    roundResult.includes('JACKPOT') ? 'bg-yellow-500/20 border-yellow-400/50' :
                    roundResult.includes('TRIPLE') ? 'bg-red-500/20 border-red-400/50' :
                    roundResult.includes('DOUBLE') ? 'bg-orange-500/20 border-orange-400/50' :
                    roundResult.includes('PERFECT') ? 'bg-green-500/20 border-green-400/50' :
                    roundResult.includes('GAME OVER') ? 'bg-red-500/20 border-red-400/50' : 'bg-slate-500/20 border-slate-400/50'
                  }`}>
                    <p className={`text-lg sm:text-xl md:text-2xl lg:text-3xl font-extrabold drop-shadow-lg ${
                      roundResult.includes('JACKPOT') ? 'text-yellow-300' :
                      roundResult.includes('TRIPLE') ? 'text-red-300' :
                      roundResult.includes('DOUBLE') ? 'text-orange-300' :
                      roundResult.includes('PERFECT') ? 'text-green-300' :
                      roundResult.includes('GAME OVER') ? 'text-red-300' : 'text-slate-300'
                    }`}>
                      {roundResult}
                    </p>
                  </div>
                </div>
              )}

              {/* Stop Button */}
              {gameState === 'running' && (
                <button
                  onClick={stopAllTimers}
                  className="w-full py-4 sm:py-5 bg-gradient-to-r from-red-600 via-red-500 to-red-600 hover:from-red-500 hover:via-red-400 hover:to-red-500 text-white text-lg sm:text-xl md:text-2xl font-extrabold rounded-xl transition-all transform hover:scale-105 active:scale-95 shadow-2xl shadow-red-500/60 border-2 border-red-400"
                >
                  <div className="animate-pulse">✋ STOP ALL TIMERS</div>
                  <div className="text-sm sm:text-base mt-1 opacity-80 font-normal">Stop within 0.5s window for bonus!</div>
                </button>
              )}
            </>
          )}

          {/* CASHOUT DECISION STATE */}
          {gameState === 'cashout_decision' && (
            <>
              <div className="bg-gradient-to-br from-blue-600/90 to-blue-700/90 p-5 sm:p-6 rounded-2xl text-center border-2 border-blue-400/50 shadow-2xl backdrop-blur-sm">
                <p className="text-2xl sm:text-3xl font-extrabold text-white mb-4 drop-shadow-lg">💰 CASHOUT OR RISK IT?</p>
                <div className="bg-slate-900/80 rounded-xl p-4 sm:p-5 space-y-4 border border-slate-700">
                  <p className="text-base sm:text-lg text-blue-100 font-semibold">You&apos;ve reached {wins} wins!</p>
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 py-4 border-t border-slate-700">
                    <div className="text-left w-full sm:w-auto bg-green-500/10 p-3 sm:p-4 rounded-lg border border-green-500/30">
                      <p className="text-xs sm:text-sm text-slate-300 mb-2">Cashout Now:</p>
                      <p className="text-xl sm:text-2xl font-bold text-green-400">{getCashoutInfo(selectedMultiplier).cashoutMultiplier}× = {Math.floor(getCashoutReward())} 🪙</p>
                    </div>
                    <div className="text-right w-full sm:w-auto bg-yellow-500/10 p-3 sm:p-4 rounded-lg border border-yellow-500/30">
                      <p className="text-xs sm:text-sm text-slate-300 mb-2">Risk It For:</p>
                      <p className="text-xl sm:text-2xl font-bold text-yellow-400">{selectedMultiplier}× = {Math.floor(currentReward)} 🪙</p>
                    </div>
                  </div>
                  <p className="text-sm sm:text-base text-blue-200 font-semibold">Wins: {wins}/{requiredWins}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <button
                  onClick={handleCashout}
                  className="py-4 sm:py-5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white text-base sm:text-lg font-extrabold rounded-xl transition-all transform hover:scale-105 active:scale-95 shadow-xl shadow-green-500/50 border-2 border-green-400 ring-2 ring-green-400/20"
                >
                  💰 CASHOUT
                </button>
                <button
                  onClick={handleRiskIt}
                  className="py-4 sm:py-5 bg-gradient-to-r from-yellow-600 to-yellow-700 hover:from-yellow-500 hover:to-yellow-600 text-white text-base sm:text-lg font-extrabold rounded-xl transition-all transform hover:scale-105 active:scale-95 shadow-xl shadow-yellow-500/50 border-2 border-yellow-400 ring-2 ring-yellow-400/20"
                >
                  ⚡ RISK IT
                </button>
              </div>
            </>
          )}

          {/* JACKPOT WIN STATE */}
          {gameState === 'jackpot_win' && (
            <>
              <div className="bg-gradient-to-br from-yellow-500/90 via-yellow-600/90 to-yellow-500/90 p-5 sm:p-6 rounded-2xl text-center border-2 border-yellow-400/50 shadow-2xl backdrop-blur-sm animate-pulse">
                <p className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white mb-4 drop-shadow-lg">🎯 JACKPOT! 🎯</p>
                <div className="bg-slate-900/80 rounded-xl p-5 sm:p-6 space-y-4 border border-slate-700">
                  <p className="text-lg sm:text-xl text-yellow-100 font-semibold">Perfect simultaneous stop at 0.10!</p>
                  <p className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-yellow-300 drop-shadow-lg">{Math.floor(currentReward)} 🪙</p>
                  <p className="text-base sm:text-lg text-yellow-100 font-semibold">Instant Win!</p>
                </div>
              </div>

              <button
                onClick={restart}
                className="w-full py-4 sm:py-5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-lg sm:text-xl font-extrabold rounded-xl transition-all transform hover:scale-105 active:scale-95 shadow-xl shadow-blue-500/50 border-2 border-blue-400 ring-2 ring-blue-400/20"
              >
                🔄 PLAY AGAIN
              </button>
            </>
          )}

          {/* FAILED STATE */}
          {gameState === 'failed' && (
            <>
              <div className="bg-gradient-to-br from-red-700/90 to-red-800/90 p-5 sm:p-6 rounded-2xl text-center border-2 border-red-600/50 shadow-2xl backdrop-blur-sm">
                <p className="text-3xl sm:text-4xl font-extrabold text-white mb-4 drop-shadow-lg">💀 GAME OVER</p>
                <div className="bg-slate-900/80 rounded-xl p-5 sm:p-6 space-y-3 border border-slate-700">
                  <p className="text-lg sm:text-xl text-white font-bold">A timer hit 0.00!</p>
                  <p className="text-sm sm:text-base text-red-200">Wins: {wins}/{requiredWins}</p>
                  <p className="text-xl sm:text-2xl text-red-300 font-bold">Lost: {stake} 🪙</p>
                </div>
              </div>

              <button
                onClick={restart}
                className="w-full py-4 sm:py-5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-lg sm:text-xl font-extrabold rounded-xl transition-all transform hover:scale-105 active:scale-95 shadow-xl shadow-blue-500/50 border-2 border-blue-400 ring-2 ring-blue-400/20"
              >
                🔄 TRY AGAIN
              </button>
            </>
          )}

          {/* CASHED OUT STATE */}
          {gameState === 'cashed_out' && (
            <>
              <div className="bg-gradient-to-br from-green-600/90 via-green-700/90 to-green-600/90 p-5 sm:p-6 rounded-2xl text-center border-2 border-green-400/50 shadow-2xl backdrop-blur-sm">
                <p className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white mb-4 drop-shadow-lg">🎉 WINNER! 🎉</p>
                <div className="bg-slate-900/80 rounded-xl p-5 sm:p-6 space-y-4 border border-slate-700">
                  <p className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-yellow-300 drop-shadow-lg">{Math.floor(isEarlyCashout ? getCashoutReward() : currentReward)} 🪙</p>
                  <p className="text-base sm:text-lg text-green-100">Profit: <span className="font-bold text-yellow-300 text-xl sm:text-2xl">+{Math.floor((isEarlyCashout ? getCashoutReward() : currentReward) - stake)}</span></p>
                  <div className="flex flex-wrap justify-center gap-3 sm:gap-4 pt-2 border-t border-slate-700">
                    <p className="text-xs sm:text-sm text-green-200">Wins: {wins}/{requiredWins}</p>
                    <p className="text-xs sm:text-sm text-green-200">Multi: {isEarlyCashout ? getCashoutInfo(selectedMultiplier).cashoutMultiplier : selectedMultiplier}×</p>
                  </div>
                  {isEarlyCashout && (
                    <p className="text-base sm:text-lg text-green-300 font-semibold bg-green-500/20 px-4 py-2 rounded-lg border border-green-400/30">💰 Cashed Out Early!</p>
                  )}
                  <p className="text-sm sm:text-base text-green-200 mt-2 font-semibold">New Balance: <span className="text-green-300 font-bold text-lg">{balance}</span> 🪙</p>
                </div>
              </div>
              <button
                onClick={restart}
                className="w-full py-4 sm:py-5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-lg sm:text-xl font-extrabold rounded-xl transition-all transform hover:scale-105 active:scale-95 shadow-xl shadow-blue-500/50 border-2 border-blue-400 ring-2 ring-blue-400/20"
              >
                🔄 PLAY AGAIN
              </button>
            </>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};