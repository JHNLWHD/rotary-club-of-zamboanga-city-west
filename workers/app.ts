import { createRequestHandler } from "react-router";
import { handleContact, type ContactEnv } from "./contact";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

export default {
  fetch(request: Request, env: ContactEnv) {
    if (new URL(request.url).pathname === "/api/contact") return handleContact(request, env);
    return requestHandler(request);
  },
};
