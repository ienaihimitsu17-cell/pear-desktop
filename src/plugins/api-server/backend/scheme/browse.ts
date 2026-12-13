import { z } from '@hono/zod-openapi';

/**
 * Generic YouTube Music browse request, answered by the signed-in page.
 * Useful ids: `FEmusic_home` (home feed), `VLLM` (liked songs),
 * `FEmusic_liked_playlists` (library playlists), `VL<playlistId>` (a playlist).
 */
export const BrowseSchema = z.object({
  browseId: z.string().optional(),
  params: z.string().optional(),
  continuation: z.string().optional(),
});

/** Start playback like clicking an item in YouTube Music (song radio, album, playlist). */
export const PlaySchema = z.object({
  videoId: z.string().optional(),
  playlistId: z.string().optional(),
  params: z.string().optional(),
});

/** "Next" (watch) request: the up-next list, its filter chips and the related tab for a song. */
export const NextSchema = z.object({
  videoId: z.string().optional(),
  playlistId: z.string().optional(),
  params: z.string().optional(),
});

/** Pick one of the up-next filter chips (All / Familiar / Discover ...) by position. */
export const QueueChipSchema = z.object({
  index: z.number().int().min(0),
});
