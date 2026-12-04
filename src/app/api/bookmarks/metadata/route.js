import { NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { createClient } from "@/lib/supabase/server";
import { ensureHttpProtocol, getDomainFromUrl } from "@/lib/utils/url";

function isDisallowedHostname(hostname) {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }

  // Block private IPv4 ranges
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      return true;
    }
  }
  return false;
}

function resolveMaybeRelative(candidate, baseUrl) {
  if (!candidate) return null;
  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return null;
  }
}

export async function POST(request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const rawUrl = ensureHttpProtocol(body.url || "");

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return NextResponse.json({ error: "Invalid URL." }, { status: 400 });
    }

    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      isDisallowedHostname(parsed.hostname)
    ) {
      return NextResponse.json(
        { error: "Unsupported or private URL." },
        { status: 400 }
      );
    }

    const fallbackTitle = getDomainFromUrl(parsed.toString());
    const fallbackFavicon = `${parsed.origin}/favicon.ico`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(parsed.toString(), {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; SD-Journal-BookmarkBot/1.0; +https://sd-journal.local)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      clearTimeout(timeout);

      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || !contentType.includes("text/html")) {
        return NextResponse.json({
          title: fallbackTitle,
          description: "",
          favicon_url: fallbackFavicon,
          thumbnail_url: null,
          partial: true,
        });
      }

      const html = (await response.text()).slice(0, 250000);
      const $ = cheerio.load(html);

      const ogTitle = $('meta[property="og:title"]').attr("content")?.trim();
      const pageTitle = $("title").first().text().trim();
      const title = ogTitle || pageTitle || fallbackTitle;

      const description =
        $('meta[property="og:description"]').attr("content")?.trim() ||
        $('meta[name="description"]').attr("content")?.trim() ||
        "";

      const iconHref =
        $('link[rel="icon"]').attr("href") ||
        $('link[rel="shortcut icon"]').attr("href") ||
        $('link[rel="apple-touch-icon"]').attr("href");
      const favicon_url =
        resolveMaybeRelative(iconHref, response.url || parsed.toString()) ||
        fallbackFavicon;

      const ogImage =
        $('meta[property="og:image"]').attr("content")?.trim() ||
        $('meta[name="twitter:image"]').attr("content")?.trim();
      const thumbnail_url = resolveMaybeRelative(
        ogImage,
        response.url || parsed.toString()
      );

      return NextResponse.json({
        title: title.slice(0, 200),
        description: description.slice(0, 500),
        favicon_url,
        thumbnail_url,
        partial: false,
      });
    } catch {
      // Graceful fallback when an external site blocks scraping or times out
      return NextResponse.json({
        title: fallbackTitle,
        description: "",
        favicon_url: fallbackFavicon,
        thumbnail_url: null,
        partial: true,
      });
    }
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Metadata lookup failed." },
      { status: 500 }
    );
  }
}
