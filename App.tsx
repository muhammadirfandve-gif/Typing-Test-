import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI } from '@google/genai';
import { WORD_LIST, KEYBOARD_ROWS } from './constants';
import WordDisplay from './components/WordDisplay';
import StatsDisplay from './components/StatsDisplay';
import Button from './components/Button';
import { RefreshIcon, PlayIcon, PauseIcon } from './components/icons';

type GameState = 'waiting' | 'typing' | 'paused' | 'finished';
type PracticeMode = 'top' | 'home' | 'bottom' | 'all';

// It's recommended to handle the API key securely.
// For this example, we assume it's available as an environment variable.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const App: React.FC = () => {
  const [paragraph, setParagraph] = useState<string>('');
  const [userInput, setUserInput] = useState('');
  const [gameState, setGameState] = useState<GameState>('waiting');
  
  // Settings
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('all');
  const [wordCount, setWordCount] = useState<number>(50);
  const [customDuration, setCustomDuration] = useState<number>(60);


  // API State
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Stats
  const [startTime, setStartTime] = useState<number | null>(null);
  const [timeTaken, setTimeTaken] = useState(0);
  const [timeLeft, setTimeLeft] = useState(customDuration);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const targetText = paragraph;

  const resetState = useCallback((clearParagraph: boolean) => {
    setUserInput('');
    setStartTime(null);
    setTimeTaken(0);
    setWpm(0);
    setAccuracy(0);
    setTimeLeft(customDuration);
    setGameState('waiting');
    if (clearParagraph) {
        setParagraph('');
    }
    inputRef.current?.focus();
  }, [customDuration]);
  
  const generateNewTest = useCallback(async () => {
    resetState(true);
    setIsLoading(true);
    setApiError(null);
    try {
      let prompt: string;
      const numWords = Math.max(10, Math.min(1000, wordCount)); // Clamp word count
      if (practiceMode === 'all') {
        prompt = `Generate a paragraph of about ${numWords} common English words suitable for a typing test. The paragraph should be simple, use lowercase letters only, contain no special characters or punctuation, and be appropriate for all audiences.`;
      } else {
        const letters = KEYBOARD_ROWS[practiceMode].join(', ');
        const rowName = practiceMode.charAt(0).toUpperCase() + practiceMode.slice(1) + ' Row';
        prompt = `Generate a grammatically correct paragraph of about ${numWords} words for a typing test. This is for the ${rowName}. Crucially, you must use ONLY the following letters: ${letters}. Do not use any other letters. The paragraph should be simple, use lowercase letters only, and contain no special characters or punctuation.`;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const text = response.text.trim().toLowerCase().replace(/[^a-z\s]/g, ''); // Sanitize
      setParagraph(text);
      setGameState('typing');
      setStartTime(Date.now());
      setTimeLeft(customDuration);
    } catch (error) {
      console.error("Gemini API call failed:", error);
      // Fallback to local word list if API fails for 'all' mode
      if (practiceMode === 'all') {
          const fallbackText = [...WORD_LIST].sort(() => 0.5 - Math.random()).slice(0, wordCount).join(' ');
          setParagraph(fallbackText);
          setGameState('typing');
          setStartTime(Date.now());
          setTimeLeft(customDuration);
      } else {
        setApiError("Could not generate a new test. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [practiceMode, resetState, wordCount, customDuration]);


  const finishTest = useCallback(() => {
    if ((gameState !== 'typing' && gameState !== 'paused') || !startTime) return;

    setGameState('finished');
    
    const duration = Math.min(customDuration - timeLeft, customDuration);
    setTimeTaken(duration);

    const typedText = userInput.slice(0, targetText.length);
    let correct = 0;
    typedText.split('').forEach((char, index) => {
        if (targetText[index] === char) {
            correct++;
        }
    });
    
    const acc = typedText.length > 0 ? (correct / typedText.length) * 100 : 0;
    setAccuracy(acc);

    const wordsTyped = typedText.length / 5;
    const minutes = duration / 60;
    setWpm(minutes > 0 ? Math.round(wordsTyped / minutes) : 0);
  }, [gameState, startTime, targetText, userInput, customDuration, timeLeft]);

  useEffect(() => {
    let timer: number;
    if (gameState === 'typing' && startTime) {
      timer = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            finishTest();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => window.clearInterval(timer);
  }, [gameState, startTime, finishTest]);

  const handleReset = useCallback(() => {
    resetState(false);
  }, [resetState]);

  const handlePauseResume = () => {
      if (gameState === 'typing') {
          setGameState('paused');
      } else if (gameState === 'paused') {
          setGameState('typing');
          inputRef.current?.focus();
      }
  };
  
  useEffect(() => {
    if (gameState === 'typing' || gameState === 'waiting') {
      inputRef.current?.focus();
    }
  }, [gameState, paragraph]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    if (gameState === 'finished' || gameState === 'paused' || (gameState === 'typing' && value.length > targetText.length)) return;

    // This handles starting the test after a reset, where the paragraph is already present.
    if (gameState === 'waiting' && paragraph && !isLoading) {
        setGameState('typing');
        setStartTime(Date.now());
        setTimeLeft(customDuration);
    }
    
    if (gameState === 'typing' || (gameState === 'waiting' && paragraph)) {
        setUserInput(value);
        if (value.length === targetText.length) {
            finishTest();
        }
    }
  };

  const renderSettings = () => {
    const isTestRunning = gameState === 'typing' || gameState === 'paused';
    return (
      <div className="flex flex-col gap-4">
        <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300 mb-2">Test Options</h3>
        <div className="flex items-center justify-between">
            <label htmlFor="word-count" className="font-semibold text-gray-600 dark:text-gray-400">Words</label>
            <input 
                type="number"
                id="word-count"
                value={wordCount}
                onChange={(e) => setWordCount(parseInt(e.target.value, 10) || 10)}
                className="w-24 px-3 py-1.5 bg-yellow-100 dark:bg-neutral-700 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50"
                min="10" max="1000" disabled={isTestRunning} />
        </div>
        <div className="flex items-center justify-between">
            <label htmlFor="duration" className="font-semibold text-gray-600 dark:text-gray-400">Seconds</label>
            <input 
                type="number"
                id="duration"
                value={customDuration}
                onChange={(e) => setCustomDuration(parseInt(e.target.value, 10) || 1)}
                className="w-24 px-3 py-1.5 bg-yellow-100 dark:bg-neutral-700 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50"
                min="1" max="600" disabled={isTestRunning} />
        </div>
      </div>
    );
  };
  
  const renderModeSelector = () => {
    const isTestRunning = gameState === 'typing' || gameState === 'paused';
    const modes: { id: PracticeMode; label: string }[] = [
        { id: 'top', label: 'Top Row' },
        { id: 'home', label: 'Home Row' },
        { id: 'bottom', label: 'Bottom Row' },
        { id: 'all', label: 'Full Practice' }
    ];
    
    return (
        <div className="flex flex-col">
          <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300 mb-2">Practice Mode</h3>
          <div className="grid grid-cols-2 gap-2">
            {modes.map(({ id, label }) => (
                <button 
                    key={id} 
                    onClick={() => setPracticeMode(id)}
                    className={`px-4 py-3 text-sm font-semibold rounded-md transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 dark:focus:ring-offset-neutral-800 ${practiceMode === id ? 'bg-red-500 text-white shadow-md scale-105' : 'bg-yellow-100 dark:bg-neutral-700 hover:bg-yellow-200 dark:hover:bg-neutral-600'} disabled:opacity-50 disabled:cursor-not-allowed`}
                    disabled={isLoading || isTestRunning}
                >
                    {label}
                </button>
            ))}
          </div>
        </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col font-sans p-4 text-gray-800 dark:text-gray-200 transition-colors duration-300">
      <header className="text-center py-8 md:py-12">
        <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 dark:text-white">
          <span className="text-red-600">Typing</span> Trainer
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2 text-lg">Hone your speed and accuracy with AI-powered tests.</p>
      </header>
      
      <main className="w-full max-w-4xl mx-auto flex-grow">
        <div className="bg-white dark:bg-neutral-800/80 backdrop-blur-sm rounded-2xl shadow-2xl p-6 sm:p-8 border border-black/5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6 border-b border-gray-200 dark:border-neutral-700 pb-6">
             <div className="md:col-span-1">
                {renderSettings()}
             </div>
             <div className="md:col-span-2">
                {renderModeSelector()}
             </div>
          </div>
          
          <StatsDisplay 
            wpm={wpm} 
            accuracy={accuracy} 
            time={timeTaken} 
            gameState={gameState}
            timeLeft={timeLeft}
          />
          
          <div 
            onClick={() => inputRef.current?.focus()}
            className="mt-6 relative min-h-[10rem] flex items-center justify-center p-6 bg-yellow-50/50 dark:bg-neutral-900/50 rounded-lg focus-within:ring-2 focus-within:ring-yellow-500 transition-all duration-300 cursor-text"
          >
            {isLoading ? (
              <p className="text-xl text-center text-gray-500 dark:text-gray-400 animate-pulse">Generating your test...</p>
            ) : apiError ? (
                <p className="text-lg text-center text-red-500 dark:text-red-400">{apiError}</p>
            ) : paragraph ? (
              <WordDisplay 
                words={targetText} 
                userInput={userInput} 
              />
            ) : (
                <p className="text-xl text-center text-gray-500 dark:text-gray-400">Choose your options and click "Start Test".</p>
            )}

            <input
              ref={inputRef}
              type="text"
              value={userInput}
              onChange={handleInputChange}
              disabled={gameState === 'finished' || gameState === 'paused' || isLoading || !paragraph}
              className="absolute inset-0 w-full h-full opacity-0 cursor-text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
            />

            {gameState === 'paused' && <div className="absolute inset-0 bg-neutral-900/70 flex items-center justify-center rounded-lg"><span className="text-white text-3xl font-bold tracking-widest animate-pulse">PAUSED</span></div>}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Button onClick={generateNewTest} className="w-full sm:w-auto" disabled={isLoading || gameState === 'typing' || gameState === 'paused'}>
              <PlayIcon />
              <span>{isLoading ? 'Generating...' : (gameState === 'finished' ? 'New Test' : 'Start Test')}</span>
            </Button>
            {(gameState === 'typing' || gameState === 'paused') && (
              <Button onClick={handlePauseResume} variant="secondary" className="w-full sm:w-auto">
                {gameState === 'paused' ? <PlayIcon /> : <PauseIcon />}
                <span>{gameState === 'paused' ? 'Resume' : 'Pause'}</span>
              </Button>
            )}
            <Button onClick={handleReset} variant="secondary" className="w-full sm:w-auto" disabled={isLoading || gameState === 'waiting'}>
              <RefreshIcon />
              <span>Reset</span>
            </Button>
          </div>
        </div>
      </main>
      <footer className="text-center py-8 text-gray-500 dark:text-gray-500 text-sm">
          <p>Powered by Gemini. Built with React, TypeScript, and Tailwind CSS.</p>
      </footer>
    </div>
  );
};

export default App;