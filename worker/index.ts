import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import { createService, structuredLog, type AppEnv } from "../lib/service";
import { applySecurityHeaders } from "../lib/security";
interface Env extends AppEnv {
    ASSETS: Fetcher;
    IMAGES: {
        input(stream: ReadableStream): {
            transform(options: Record<string, unknown>): {
                output(options: {
                    format: string;
                    quality: number;
                }): Promise<{
                    response(): Response;
                }>;
            };
        };
    };
}
interface ExecutionContext {
    waitUntil(promise: Promise<unknown>): void;
    passThroughOnException(): void;
}
interface ScheduledController {
    scheduledTime: number;
    cron: string;
}
const worker = {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
        const url = new URL(request.url);
        if (url.pathname === "/_vinext/image") {
            const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
            return handleImageOptimization(request, {
                fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
                transformImage: async (body, { width, format, quality }) => {
                    const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
                    return result.response();
                },
            }, allowedWidths);
        }
        const response = await handler.fetch(request, env, ctx);
        const secured = new Response(response.body, response);
        const path = url.pathname.replace(/\/+$/, '') || '/';
        const indexable = path === '/' || path === '/insight' || path === '/blog'
            || (path.startsWith('/blog/') && path !== '/blog/admin' && !path.startsWith('/blog/admin/'))
            || path === '/blog/rss.xml' || path === '/sitemap.xml' || path === '/robots.txt'
            || path === '/favicon.svg' || path.startsWith('/images/') || path.startsWith('/fonts/');
        applySecurityHeaders(secured.headers, request.url, { indexable });
        return secured;
    },
    async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
        ctx.waitUntil((async () => {
            const started = Date.now();
            try {
                const result = await createService(env).maintenance();
                structuredLog('info', 'maintenance.completed', { cron: controller.cron, duration_ms: Date.now() - started, ...result });
            }
            catch (error) {
                structuredLog('error', 'maintenance.failed', { cron: controller.cron, duration_ms: Date.now() - started, error: error instanceof Error ? error.message : String(error) });
            }
        })());
    },
};
export default worker;
