import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  useLoaderData,
} from "react-router";

import type { Route } from "./+types/root";
import stylesheet from "./app.css?url";
import { Provider } from "./components/ui/Provider";
import { PHProvider } from "./components/ui/PostHogProvider";
import { GlobalLayout } from "./components/ui/GlobalLayout";
import { fetchHomepageContactSection } from "./lib/contentful-api";
import type { ContactInfo, MeetingInfo } from "./lib/contentful-types";
import { Toaster } from "sonner";
import { defaultSocialImage, SITE_ORIGIN } from "~/lib/social-image";

type LoaderData = {
  siteOrigin: string;
  contactData?: {
    meetingInfo?: MeetingInfo;
    contactInfo?: ContactInfo;
  };
};

export const headers: Route.HeadersFunction | undefined =
  import.meta.env.VITE_SERVICE_PROJECT_DRAFT_PREVIEW === 'true'
    ? () => ({ 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' })
    : undefined;

export async function loader(): Promise<LoaderData> {
  const siteOrigin = SITE_ORIGIN;
  try {
    const contactSection = await fetchHomepageContactSection();
    
    if (contactSection) {
      return {
        siteOrigin,
        contactData: {
          meetingInfo: contactSection.meetingInfo,
          contactInfo: contactSection.contactInfo,
        },
      };
    }
    
    return { siteOrigin, contactData: undefined };
  } catch (error) {
    if (globalThis.__STRICT_CONTENT__) throw error;
    console.error('Error loading contact data in root:', error);
    return { siteOrigin, contactData: undefined };
  }
}

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: "Rotary Club of Zamboanga City West | Service Above Self" },
  { name: "description", content: "Rotary Club of Zamboanga City West publishes its community projects, club leadership, and Foundation giving records. Chartered June 2, 1971." },
  
  // Open Graph fallback tags
  { property: "og:title", content: "Rotary Club of Zamboanga City West | Service Above Self" },
  { property: "og:description", content: "Rotary Club of Zamboanga City West serves our community through meaningful projects focused on peacebuilding, education, healthcare, clean water, and community development." },
  { property: "og:type", content: "website" },
  { property: "og:url", content: "https://rotaryzcwest.org" },
  { property: "og:image", content: defaultSocialImage(matches) },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: "Rotary Club of Zamboanga City West — Service, in full view." },
  { property: "og:site_name", content: "Rotary Club of Zamboanga City West" },
  { property: "og:locale", content: "en_US" },
  
  // Twitter Card fallback tags
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:title", content: "Rotary Club of Zamboanga City West | Service Above Self" },
  { name: "twitter:description", content: "Local service and documented impact since 1971." },
  { name: "twitter:image", content: defaultSocialImage(matches) },
  { name: "twitter:image:alt", content: "Rotary Club of Zamboanga City West — Service, in full view." },
];

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;500;600;700;800&display=swap",
  },
  { rel: "stylesheet", href: stylesheet },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const { contactData } = useLoaderData() as LoaderData;

  return (
    <Provider>
      <PHProvider>
        <GlobalLayout contactData={contactData}>
            <Outlet />
        </GlobalLayout>
        <Toaster position="top-right" richColors />
      </PHProvider>
    </Provider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
