import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GAME_MAP, GAMES, isValidGameSlug } from '@/lib/games';
import { PlayGameClient } from '@/components/PlayGameClient';

export function generateStaticParams() {
  return GAMES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidGameSlug(slug)) {
    return { title: 'اللعبة غير موجودة' };
  }
  const game = GAME_MAP[slug];
  return {
    title: game.title,
    description: game.subtitle,
    openGraph: {
      title: `${game.title} | Rupooza Arcade`,
      description: game.subtitle,
      images: [{ url: game.coverImage, alt: game.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${game.title} | Rupooza Arcade`,
      description: game.subtitle,
      images: [game.coverImage],
    },
  };
}

export default async function PlayPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidGameSlug(slug)) {
    notFound();
  }
  return <PlayGameClient slug={slug} />;
}
