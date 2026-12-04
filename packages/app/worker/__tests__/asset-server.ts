/** The exported `index.html`, in the parts the Worker writes into. */
export const SHELL =
  '<!doctype html><html lang="en"><head><title>Alia</title></head><body><div id="root"></div></body></html>';

/**
 * The asset binding as `wrangler.toml` configures it (`not_found_handling = "none"`): the files of
 * the export, and a 404 for anything else.
 */
export function assetServer(files: Record<string, string> = {}) {
  const served: Record<string, string> = { '/': 'text/html', ...files };
  return {
    ASSETS: {
      fetch: async (request: Request) => {
        const type = served[new URL(request.url).pathname];
        if (!type) return new Response(null, { status: 404 });
        return new Response(type === 'text/html' ? SHELL : 'bytes', {
          status: 200,
          headers: { 'content-type': type, etag: '"abc"' },
        });
      },
    },
  };
}
