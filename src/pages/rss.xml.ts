import type { APIRoute } from "astro";
import { createZigReleaseFeed } from "../lib/zig-rss";

export const GET: APIRoute = (context) => createZigReleaseFeed(context, "en");
