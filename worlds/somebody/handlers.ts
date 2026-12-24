import type { Built, Post, World } from './parts';
export async function build(_w: World): Promise<Built & { post: Post }> { return { post: { send(_t, _f, done) { done(); }, sendPlayer() {}, riding: () => false } }; }
