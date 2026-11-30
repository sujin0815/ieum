export default {
  async fetch(request) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Api-Key",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    try {
      const reqUrl = new URL(request.url);
      const pathname = reqUrl.pathname.replace(/\/+$/, "") || "/";

      let upstreamPath = "/v1/category/bestsellerRealtime";
      if (pathname.endsWith("/itemList")) {
        upstreamPath = "/v1/goods/itemList";
      } else if (pathname.endsWith("/itemDetail")) {
        upstreamPath = "/v1/goods/itemDetail";
      } else if (pathname.endsWith("/bestsellerRealtime")) {
        upstreamPath = "/v1/category/bestsellerRealtime";
      }

      const targetUrl = new URL(`https://apis.yes24.com${upstreamPath}`);
      reqUrl.searchParams.forEach((value, key) => {
        targetUrl.searchParams.set(key, value);
      });

      const apiKey =
        request.headers.get("X-Api-Key") ||
        reqUrl.searchParams.get("apiKey") ||
        "";

      const upstreamHeaders = {
        "User-Agent": "Mozilla/5.0",
        Accept: "application/json, text/plain, */*",
      };
      if (apiKey) {
        upstreamHeaders["X-Api-Key"] = apiKey;
      }

      const upstreamRes = await fetch(targetUrl.toString(), {
        method: "GET",
        headers: upstreamHeaders,
      });

      const bodyText = await upstreamRes.text();

      return new Response(bodyText, {
        status: upstreamRes.status,
        headers: {
          "Content-Type":
            upstreamRes.headers.get("Content-Type") ||
            "application/json; charset=utf-8",
          ...corsHeaders,
        },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "YES24 Worker 중계 실패",
          detail: error instanceof Error ? error.message : String(error),
        }),
        {
          status: 502,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...corsHeaders,
          },
        }
      );
    }
  },
};
