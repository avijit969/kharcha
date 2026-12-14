// Runs only for requests that matched no file in dist/.
//
// Expo's static export writes a dynamic route such as src/app/khata/[id]/index.tsx
// to a literal `khata/[id]/index.html`, so a real URL like /khata/k57abc has no
// file of its own. Serve the page of the matching route pattern instead; the
// router reads the id from the URL once it hydrates.

/** Route patterns from src/app with dynamic segments, most specific first. */
const DYNAMIC_ROUTES = [
  "/khata/[id]/insights",
  "/khata/[id]/invite",
  "/khata/[id]/kharchas",
  "/khata/[id]/members",
  "/khata/[id]/settlements",
  "/khata/[id]",
  "/invite/[id]",
];

function matches(pattern, segments) {
  const parts = pattern.split("/").filter(Boolean);
  return (
    parts.length === segments.length &&
    parts.every((part, i) => /^\[.+\]$/.test(part) || part === segments[i])
  );
}

export default {
  /** @param {Request} request @param {{ ASSETS: { fetch: typeof fetch } }} env */
  async fetch(request, env) {
    const url = new URL(request.url);
    const segments = url.pathname.split("/").filter(Boolean);
    const route = DYNAMIC_ROUTES.find((pattern) => matches(pattern, segments));

    if (route && (request.method === "GET" || request.method === "HEAD")) {
      // The assets store keys these files by their encoded name (%5Bid%5D).
      const path = route.replaceAll("[", "%5B").replaceAll("]", "%5D");
      const page = await env.ASSETS.fetch(new URL(path, url), request);
      if (page.ok) return page;
    }

    const notFound = await env.ASSETS.fetch(new URL("/+not-found", url));
    return new Response(notFound.ok ? notFound.body : "Not found", {
      status: 404,
      headers: notFound.ok ? notFound.headers : { "content-type": "text/plain" },
    });
  },
};
