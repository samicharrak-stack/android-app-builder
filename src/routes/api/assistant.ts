import { createFileRoute } from "@tanstack/react-router";
import { companionHttp } from "@/lib/companion.server";

export const Route = createFileRoute("/api/assistant")({
  server: {
    handlers: {
      POST: ({ request }) => companionHttp(request),
      OPTIONS: ({ request }) => companionHttp(request),
    },
  },
});
