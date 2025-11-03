import React from 'react';

interface WordDisplayProps {
  words: string;
  userInput: string;
}

const WordDisplay: React.FC<WordDisplayProps> = ({ words, userInput }) => {
  return (
    <div className="text-3xl font-mono tracking-wider text-left leading-relaxed flex flex-wrap">
      {words.split('').map((char, index) => {
        let colorClass = 'text-gray-400 dark:text-gray-500';
        let cursorClass = '';
        let decorationClass = '';

        if (index < userInput.length) {
          if (userInput[index] === char) {
            colorClass = 'text-gray-700 dark:text-gray-300';
          } else {
            colorClass = 'text-red-500 dark:text-red-400';
            decorationClass = char === ' ' ? 'bg-red-500/20 rounded' : 'underline decoration-red-500 decoration-2';
          }
        }
        
        if (index === userInput.length) {
          cursorClass = 'animate-pulse border-l-2 border-yellow-500 -ml-0.5';
        }

        return (
          <span key={index} className={`${colorClass} ${decorationClass} transition-colors duration-150 relative`}>
            {char === ' ' ? <span>&nbsp;</span> : char}
            {cursorClass && <span className={`absolute top-0 left-0 h-full ${cursorClass}`}></span>}
          </span>
        );
      })}
    </div>
  );
};

export default WordDisplay;