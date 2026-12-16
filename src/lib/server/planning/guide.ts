import { error } from '@sveltejs/kit';
import { createHash } from 'node:crypto';
import { openAsBlob } from 'node:fs';
import { join } from 'node:path';
import { hasStudioRole } from '../executive-access.ts';
import { executive } from './studio.ts';

// Pin the reviewed cuts, selectable captions and matching transcripts.
const files = new Map([
	['tour.mp4', 'cf588cb1cdee14f4b838d5e0a01ad863e6a94a9d1ae3d9941d605d105c38955a'],
	['tour.txt', 'd8900733b20e01980a1057d75322e27ccd65112181f23309a5a574eeac683a4f'],
	['tour.vtt', '2a5281da912a82f3b7db4aa45f3c967c6432d091bfd093e3cfedbd3bb17f80c6'],
	['voice.mp4', 'ca82ac9a7e34fe1ba66b0927ed2e295b4a2eeabc613cd16ec1a0f8b518aa86fc'],
	['voice.txt', '6e5fd523179568a1d83edc284a30658ad434aff75be57fd19c4a420eb3c62608'],
	['voice.vtt', '42d3952cfcaa917a0d50c5739a004e8f5d5749fc0d9eff8dea68d3a4d9825753']
]);

function remote(env: NodeJS.ProcessEnv) {
	const url = env.FLIHUB_STUDIO_MEDIA_URL;
	if (!url || !env.FLIHUB_STUDIO_MEDIA_TOKEN || !URL.canParse(url)) return null;
	const base = new URL(url);
	if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash)
		return null;
	if (!base.pathname.endsWith('/')) base.pathname += '/';
	return base;
}

export function guideConfigured(dev: boolean, env: NodeJS.ProcessEnv) {
	if (dev) return Boolean(env.FLIHUB_STUDIO_MEDIA_DIR);
	return (
		env.FLIHUB_PLANNING_ENABLED === 'true' &&
		env.FLIHUB_EXECUTIVE_MODE === 'roles' &&
		Boolean(remote(env))
	);
}

export async function authorizeGuide(locals: App.Locals, dev: boolean, env: NodeJS.ProcessEnv) {
	if (!guideConfigured(dev, env)) error(404);
	if (dev) await executive(locals, true, env);
	else if (!(await hasStudioRole(locals))) error(403);
}

// Only an authenticated server request reaches the private origin. The two reviewed
// clips are small enough to verify before serving any byte range to the browser.
export async function guideFile(
	asset: string,
	dev: boolean,
	env: NodeJS.ProcessEnv
): Promise<Blob> {
	const digest = files.get(asset);
	if (!digest) error(404);
	if (dev && env.FLIHUB_STUDIO_MEDIA_DIR) {
		return openAsBlob(join(env.FLIHUB_STUDIO_MEDIA_DIR, asset)).catch(() => error(404));
	}
	const base = remote(env);
	if (!base) error(404);
	const response = await fetch(new URL(asset, base), {
		headers: { Authorization: 'Bearer ' + env.FLIHUB_STUDIO_MEDIA_TOKEN },
		redirect: 'error',
		signal: AbortSignal.timeout(15000)
	}).catch(() => error(503, 'Studio media unavailable.'));
	if (response.status !== 200 || !response.body) error(503);
	const reader = response.body.getReader();
	const hash = createHash('sha256');
	const chunks: Uint8Array<ArrayBuffer>[] = [];
	let size = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > 4 * 1024 * 1024) {
				await reader.cancel();
				error(503);
			}
			hash.update(value);
			chunks.push(new Uint8Array(value));
		}
	} catch {
		error(503, 'Studio media unavailable.');
	}
	if (hash.digest('hex') !== digest) error(503, 'Unrecognized Studio media.');
	return new Blob(chunks);
}
