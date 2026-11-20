import type { AppGameData, AppGameKind, AppGameLinkResolver } from '../src'

export default function resolveAppGameLink(
  item: Readonly<AppGameData>,
  kind: AppGameKind,
  catalogPath?: string,
): ReturnType<AppGameLinkResolver>
