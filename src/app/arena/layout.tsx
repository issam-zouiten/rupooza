import { ArenaComingSoon } from '@/components/arena/ArenaComingSoon';
import { ARENA_COMING_SOON } from '@/lib/arena/featureFlag';

export default function ArenaLayout({ children }: { children: React.ReactNode }) {
  if (ARENA_COMING_SOON) {
    return <ArenaComingSoon />;
  }
  return <>{children}</>;
}
