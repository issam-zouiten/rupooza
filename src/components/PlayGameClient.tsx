'use client';

import type { GameSlug } from '@/lib/games';
import { GameShell } from './GameShell';
import { SchulteGame } from './games/SchulteGame';
import { StroopGame } from './games/StroopGame';
import { MemoryRotationGame } from './games/MemoryRotationGame';
import { ColorShadeGame } from './games/ColorShadeGame';
import { PauseBullseyeGame } from './games/PauseBullseyeGame';
import { EmojiBlitzGame } from './games/EmojiBlitzGame';
import { SpeedMathGame } from './games/SpeedMathGame';
import { LogicRiddlesGame } from './games/LogicRiddlesGame';
import { PatternSequenceGame } from './games/PatternSequenceGame';

export function PlayGameClient({ slug }: { slug: GameSlug }) {
  return (
    <GameShell slug={slug}>
      {({ onFinish }) => {
        switch (slug) {
          case 'schulte-table':
            return <SchulteGame onFinish={onFinish} />;
          case 'stroop-trap':
            return <StroopGame onFinish={onFinish} />;
          case 'memory-rotation':
            return <MemoryRotationGame onFinish={onFinish} />;
          case 'color-shade-eye':
            return <ColorShadeGame onFinish={onFinish} />;
          case 'pause-bullseye':
            return <PauseBullseyeGame onFinish={onFinish} />;
          case 'emoji-blitz':
            return <EmojiBlitzGame onFinish={onFinish} />;
          case 'speed-math':
            return <SpeedMathGame onFinish={onFinish} />;
          case 'logic-riddles':
            return <LogicRiddlesGame onFinish={onFinish} />;
          case 'pattern-sequence':
            return <PatternSequenceGame onFinish={onFinish} />;
        }
      }}
    </GameShell>
  );
}
