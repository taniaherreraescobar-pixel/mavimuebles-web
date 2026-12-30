import type { APIRoute } from 'astro';
import { registrarConsulta } from '../../lib/registro';

// Única ruta con servidor: corre como función en Vercel.
export const prerender = false;

export const POST: APIRoute = ({ request }) =>
  registrarConsulta(request, {
    webhook: process.env.CONSULTAS_WEBHOOK_URL ?? import.meta.env.CONSULTAS_WEBHOOK_URL,
    sitio: import.meta.env.SITE,
  });
