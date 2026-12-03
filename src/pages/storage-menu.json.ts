import type { APIRoute } from 'astro';
import { storageMenuPayload } from '../lib/browse';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(JSON.stringify(storageMenuPayload()), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
