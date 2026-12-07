import { DuelStageClient } from '@/components/arena/DuelStageClient';

export default async function ArenaDuelPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  return <DuelStageClient matchId={matchId} />;
}
