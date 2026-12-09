// The Hampy website's Worker. Cloudflare serves almost every file straight from _site
// without running this code. Only the songs on the flavor pages (/audio/*) come through
// here, as set by "run_worker_first" in wrangler.jsonc.
//
// Why: iPhones and iPads play audio by first asking for a small piece of the file
// ("Range: bytes=0-1") and expect only that piece back (status 206). Cloudflare's file
// serving sends the whole file instead (status 200), and Safari then refuses to play the
// song. This code answers those requests with just the piece asked for.

export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const range = request.headers.get('Range');
    if (response.status !== 200 || (request.method !== 'GET' && request.method !== 'HEAD')) return response;

    const headers = new Headers(response.headers);
    headers.set('Accept-Ranges', 'bytes');
    // If-Range: only send a piece when the browser's copy is still the current file.
    const ifRange = request.headers.get('If-Range');
    const etag = response.headers.get('ETag');
    if (!range || (ifRange && ifRange !== etag)) {
      return new Response(response.body, { status: 200, headers });
    }

    // A HEAD request has no body, so its size comes from Content-Length.
    const head = request.method === 'HEAD';
    const body = head ? null : await response.arrayBuffer();
    const size = head ? Number(response.headers.get('Content-Length')) : body.byteLength;
    if (head && !size) return new Response(null, { status: 200, headers });
    const piece = parseRange(range, size);
    if (piece === 'whole') return new Response(body, { status: 200, headers });
    if (!piece) {
      headers.set('Content-Range', `bytes */${size}`);
      headers.delete('Content-Length');
      return new Response(null, { status: 416, headers });
    }
    const [start, end] = piece;
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(head ? null : body.slice(start, end + 1), { status: 206, headers });
  },
};

// "bytes=0-1", "bytes=500-" or "bytes=-500" -> [start, end]. A request for several pieces
// at once gets the whole file ('whole'); a piece past the end of the file gets null.
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return header.includes(',') ? 'whole' : null;
  let start, end;
  if (m[1] === '') {
    if (m[2] === '') return null;
    const n = Number(m[2]);
    if (n === 0) return null;
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return null;
  return [start, end];
}
