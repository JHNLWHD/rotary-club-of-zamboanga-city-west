import { createClient } from 'contentful';
import pMemoize from 'p-memoize';

// Contentful client configuration
export const contentfulClient = createClient({
  space: import.meta.env.VITE_CONTENTFUL_SPACE_ID || '',
  accessToken: import.meta.env.VITE_CONTENTFUL_ACCESS_TOKEN || '',
  environment: import.meta.env.VITE_CONTENTFUL_ENVIRONMENT || 'master',
  // Some networks drop about half of new connections to Contentful, while the largest query answers in under 1 s.
  // Give up on a stalled one after 5 s, not the default 30 s, and allow more than the default 5 retries.
  timeout: 5_000,
  retryLimit: 10,
});

// Prerendering runs every loader twice per page (HTML and .data) in one process, so without this the
// same queries go to Contentful again for each page. Off in dev, where edits must show on reload.
if (import.meta.env.PROD) {
  contentfulClient.getEntries = pMemoize(contentfulClient.getEntries, { cacheKey: JSON.stringify });
}

// Contentful environment variables type
export type ContentfulConfig = {
  spaceId: string;
  accessToken: string;
  environment: string;
};

// Helper function to get contentful config
export function getContentfulConfig(): ContentfulConfig {
  return {
    spaceId: import.meta.env.VITE_CONTENTFUL_SPACE_ID || '',
    accessToken: import.meta.env.VITE_CONTENTFUL_ACCESS_TOKEN || '',
    environment: import.meta.env.VITE_CONTENTFUL_ENVIRONMENT || 'master',
  };
}

// Helper function to validate contentful config
export function validateContentfulConfig(config: ContentfulConfig): boolean {
  return !!(config.spaceId && config.accessToken);
} 