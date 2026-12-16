import { dev } from '$app/env';
import { authorizeGuide, guideFile } from '$lib/server/planning/guide';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, request }) => {
	await authorizeGuide(locals, dev, process.env);
	const { asset } = params;
	if (!asset.endsWith('.mp4') && !asset.endsWith('.vtt'))
		return new Response(null, { status: 404 });
	const file = await guideFile(asset, dev, process.env);
	const headers = new Headers({
		'Cache-Control': 'private, no-store',
		'Cross-Origin-Resource-Policy': 'same-origin',
		'Content-Type': asset.endsWith('.mp4') ? 'video/mp4' : 'text/vtt; charset=utf-8',
		'Accept-Ranges': 'bytes'
	});
	// Serve single byte ranges for media seeking. Ignore unsupported multi-range requests.
	const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
	if (range && (range[1] || range[2])) {
		const start = range[1] ? Number(range[1]) : Math.max(0, file.size - Number(range[2]));
		const end = range[1] && range[2] ? Math.min(file.size - 1, Number(range[2])) : file.size - 1;
		if (start > end) {
			headers.set('Content-Range', 'bytes */' + file.size);
			return new Response(null, { status: 416, headers });
		}
		headers.set('Content-Range', `bytes ${start}-${end}/${file.size}`);
		headers.set('Content-Length', String(end - start + 1));
		return new Response(file.slice(start, end + 1), { status: 206, headers });
	}
	headers.set('Content-Length', String(file.size));
	return new Response(file, { headers });
};
