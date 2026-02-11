/**
 * 📈 faf score - Scoring Command
 * Calculates .faf completeness score with detailed breakdown
 */

import { scoreCommandV3 } from "./score-v3";

interface ScoreOptions {
  details?: boolean;
  minimum?: string;
  compiler?: boolean;
  trace?: boolean;
  verify?: string;
  checksum?: boolean;
  breakdown?: boolean;
}

function extractPositionalScoreTargetFromArgv(): string | undefined {
  const args = process.argv.slice(2);
  const positionalTokens = args.filter(token => !token.startsWith('-'));
  const scoreTokenIndex = positionalTokens.indexOf('score');
  if (scoreTokenIndex !== -1 && positionalTokens.length > scoreTokenIndex + 1) {
    return positionalTokens[scoreTokenIndex + 1];
  }

  const scoreIndex = args.indexOf('score');
  if (scoreIndex === -1) {return undefined;}
  const afterScore = args.slice(scoreIndex + 1);
  const optionsWithValues = new Set(['--verify', '--minimum', '--color-scheme']);

  for (let i = 0; i < afterScore.length; i++) {
    const token = afterScore[i];

    if (token.startsWith('--')) {
      if (token.includes('=')) {
        continue;
      }
      if (optionsWithValues.has(token)) {
        i++;
      }
      continue;
    }

    if (token.startsWith('-')) {
      continue;
    }

    return token;
  }

  return undefined;
}

export async function scoreFafFile(file?: string, options: ScoreOptions = {}) {
  const resolvedFile = file || extractPositionalScoreTargetFromArgv();

  // Always use compiler-based scoring (Mk3)
  return scoreCommandV3(resolvedFile, {
    trace: options.trace,
    verify: options.verify,
    breakdown: options.breakdown,
    checksum: options.checksum,
    verbose: options.details
  });
}
