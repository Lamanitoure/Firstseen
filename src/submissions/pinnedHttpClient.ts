import http from "node:http";
import https from "node:https";

interface PinnedRequestOptions {
  url: URL;
  address: string;
  method: "GET" | "HEAD";
  signal: AbortSignal;
  headers: Record<string, string>;
}

/**
 * Connects to an address already checked by the caller while preserving the
 * original hostname for HTTP Host and HTTPS SNI. This prevents a second DNS
 * lookup from changing the destination after validation.
 */
export function requestPinnedUrl(options: PinnedRequestOptions): Promise<Response> {
  const { url, address, method, signal, headers } = options;
  const transport = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: address,
        port: url.port || undefined,
        method,
        path: `${url.pathname}${url.search}`,
        headers: { ...headers, host: url.host },
        ...(url.protocol === "https:" ? { servername: url.hostname } : {}),
        signal,
      },
      (response) => {
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(response.headers)) {
          if (Array.isArray(value)) {
            for (const item of value) responseHeaders.append(name, item);
          } else if (value !== undefined) {
            responseHeaders.set(name, value);
          }
        }
        // The probe needs status and headers only; never download the page body.
        response.destroy();
        resolve(
          new Response(null, {
            status: response.statusCode ?? 0,
            headers: responseHeaders,
          })
        );
      }
    );
    request.once("error", reject);
    request.end();
  });
}
