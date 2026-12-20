import { createRequestHandler } from "react-router";
import { handleContact, type ContactEnv } from "./contact";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

export default {
  fetch(request: Request, env: ContactEnv) {
    if (new URL(request.url).pathname === "/api/contact") return handleContact(request, env);
    // Only /api/contact is dynamic; skip the React SSR (over the Free-plan CPU limit) for any other /api path.
    if (new URL(request.url).pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return requestHandler(request);
  },
};
