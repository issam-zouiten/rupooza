'use client';

import {
  BrainCircuit,
  Calculator,
  Clapperboard,
  Crosshair,
  Crown,
  LayoutGrid,
  Palette,
  RotateCw,
  ScanEye,
  Shapes,
  Shield,
  Zap,
} from 'lucide-react';
import type { GameSlug } from '@/lib/games';

interface GameIconProps {
  slug: GameSlug;
  size?: 'sm' | 'md' | 'lg';
}

const ICON_CONFIG: Record<
  GameSlug,
  {
    Icon: typeof LayoutGrid;
    gradient: string;
    iconColor: string;
    ring: string;
  }
> = {
  'schulte-table': {
    Icon: LayoutGrid,
    gradient: 'from-[#FFE600]/25 to-[#FF9D00]/10',
    iconColor: 'text-arcade-yellow',
    ring: 'border-arcade-yellow/50',
  },
  'stroop-trap': {
    Icon: Palette,
    gradient: 'from-[#FF1E8E]/25 to-[#9B1BFF]/15',
    iconColor: 'text-arcade-pink',
    ring: 'border-arcade-pink/50',
  },
  'memory-rotation': {
    Icon: RotateCw,
    gradient: 'from-[#00E5FF]/25 to-[#3A6BFF]/15',
    iconColor: 'text-arcade-cyan',
    ring: 'border-arcade-cyan/50',
  },
  'color-shade-eye': {
    Icon: ScanEye,
    gradient: 'from-[#00FF87]/25 to-[#00B8D4]/15',
    iconColor: 'text-arcade-green',
    ring: 'border-arcade-green/50',
  },
  'pause-bullseye': {
    Icon: Crosshair,
    gradient: 'from-[#FFE600]/25 to-[#FF1E8E]/15',
    iconColor: 'text-arcade-yellow',
    ring: 'border-arcade-yellow/50',
  },
  'emoji-blitz': {
    Icon: Clapperboard,
    gradient: 'from-[#8B4DFF]/30 to-[#FF1E8E]/15',
    iconColor: 'text-purple-300',
    ring: 'border-purple-400/50',
  },
  'speed-math': {
    Icon: Calculator,
    gradient: 'from-[#00E5FF]/25 to-[#FFE600]/15',
    iconColor: 'text-arcade-cyan',
    ring: 'border-arcade-cyan/50',
  },
  'logic-riddles': {
    Icon: BrainCircuit,
    gradient: 'from-[#FF1E8E]/25 to-[#FFE600]/15',
    iconColor: 'text-arcade-pink',
    ring: 'border-arcade-pink/50',
  },
  'pattern-sequence': {
    Icon: Shapes,
    gradient: 'from-[#00FF87]/25 to-[#8B4DFF]/15',
    iconColor: 'text-arcade-green',
    ring: 'border-arcade-green/50',
  },
};

export function GameIcon({ slug, size = 'md' }: GameIconProps) {
  const cfg = ICON_CONFIG[slug];
  const { Icon } = cfg;

  const boxSize =
    size === 'sm'
      ? 'h-8 w-8 rounded-xl'
      : size === 'lg'
      ? 'h-11 w-11 rounded-2xl'
      : 'h-10 w-10 rounded-xl';
  const iconSize =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-5 w-5' : 'h-5 w-5';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border bg-gradient-to-br ${cfg.gradient} ${cfg.ring} ${boxSize} shadow-inner backdrop-blur-md`}
    >
      <Icon className={`${iconSize} ${cfg.iconColor}`} strokeWidth={2.25} />
    </span>
  );
}

export function RankTierIcon({
  tier,
  color,
}: {
  tier: 'legend' | 'pro' | 'challenger';
  color: string;
}) {
  const Icon = tier === 'legend' ? Crown : tier === 'pro' ? Zap : Shield;
  return (
    <div
      className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-[#0D0624]/90 shadow-lg"
      style={{ boxShadow: `0 0 28px ${color}33` }}
    >
      <Icon className="h-8 w-8" style={{ color }} strokeWidth={2.2} />
    </div>
  );
}
