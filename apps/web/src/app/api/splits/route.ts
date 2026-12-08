import { NextRequest, NextResponse } from "next/server";

/**
 * Server-side proxy for POST /splits.
 *
 * The relayer API is gated by an API key (`x-api-key` header, checked against
 * the API_KEYS Cloudflare secret) because the relayer spends gas from the
 * server wallet. The key lives only on the server (Vercel env `API_KEY`) —
 * it is never exposed to the browser bundle.
 */
export async function POST(req: NextRequest) {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server misconfigured", detail: "API_KEY env is not set on the web host." },
      { status: 500 },
    );
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Server misconfigured", detail: "NEXT_PUBLIC_API_URL env is not set." },
      { status: 500 },
    );
  }

  const upstream = await fetch(`${apiUrl}/splits`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
    },
    body: await req.text(),
    // never cache a mutating call
    cache: "no-store",
  });

  const text = await upstream.text();
  return new NextResponse(text, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
  });
}
