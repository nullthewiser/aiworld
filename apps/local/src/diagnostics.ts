// What to send when asking for help. No keys, addresses, names, memories or anything that was said.
import process from 'node:process';
import { arch, release, totalmem } from 'node:os';
import type { AiStatus } from '../../../packages/domain/src/index.ts';
import { onThisComputer } from '../../../packages/domain/src/index.ts';

export interface About { version: string; logFile: string; ai: AiStatus; problems: readonly string[]; performance?: string }

export function diagnostics({ version, logFile, ai, problems, performance = 'none' }: About): string {
  return [
    `AIWorld ${version}`,
    `System: ${process.platform} ${release()} ${arch()}, ${Math.round(totalmem() / 1024 ** 3)} GB memory`,
    `AI: ${ai.provider}, model ${ai.model || 'none'}, ${onThisComputer(ai.url) ? 'on this computer' : 'elsewhere'}, ${ai.running ? 'answering' : 'not answering'}`,
    `Log file: ${logFile || 'none'}`,
    `Performance file: ${performance}`,
    'Recent problems:',
    ...(problems.length ? problems : ['none']),
  ].join('\n');
}
