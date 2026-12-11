import { handleWorkerApiRequest, type WorkerSupabaseEnv } from './server/supabaseBackend';

interface AssetsBinding {
  fetch(request: Request | string): Promise<Response>;
}

export interface Env extends WorkerSupabaseEnv {
  ASSETS?: AssetsBinding;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return handleWorkerApiRequest(request, env);
    }

    if (env.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      if (
        assetResponse.status === 404 &&
        request.method === 'GET' &&
        !url.pathname.includes('.')
      ) {
        return env.ASSETS.fetch(new Request(new URL('/', url.origin), request));
      }
      return assetResponse;
    }

    return new Response('Static assets binding not configured.', { status: 404 });
  },
};
