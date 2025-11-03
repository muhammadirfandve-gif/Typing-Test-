import React from 'react';

interface StatsDisplayProps {
  wpm: number;
  accuracy: number;
  time: number;
  gameState: 'waiting' | 'typing' | 'paused' | 'finished';
  timeLeft: number;
}

const StatItem: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="flex flex-col items-center justify-center p-4 bg-yellow-100/50 dark:bg-neutral-700/50 rounded-lg min-w-[100px] transition-colors duration-300">
    <span className="text-3xl font-bold text-red-600 dark:text-red-500">{value}</span>
    <span className="text-sm font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wider">{label}</span>
  </div>
);

const StatsDisplay: React.FC<StatsDisplayProps> = ({ wpm, accuracy, time, gameState, timeLeft }) => {
  const isFinished = gameState === 'finished';
  const isTypingOrPaused = gameState === 'typing' || gameState === 'paused';

  return (
    <div className={`transition-all duration-300 ease-in-out ${isFinished || isTypingOrPaused ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'} overflow-hidden mb-4`}>
      <div className="flex justify-center items-center gap-4 sm:gap-6">
        {isTypingOrPaused && (
          <StatItem label="Time Left" value={`${timeLeft}s`} />
        )}
        {isFinished && (
          <>
            <StatItem label="WPM" value={wpm} />
            <StatItem label="Accuracy" value={`${accuracy.toFixed(0)}%`} />
            <StatItem label="Time" value={`${time.toFixed(2)}s`} />
          </>
        )}
      </div>
    </div>
  );
};

export default StatsDisplay;