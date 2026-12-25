import { createClient } from 'contentful';
import { memoizeEntries } from './memoize-entries';

// Contentful client configuration
export const contentfulClient = memoizeEntries(createClient({
  space: import.meta.env.VITE_CONTENTFUL_SPACE_ID || '',
  accessToken: import.meta.env.VITE_CONTENTFUL_ACCESS_TOKEN || '',
  environment: import.meta.env.VITE_CONTENTFUL_ENVIRONMENT || 'master',
  // Some networks drop about half of new connections to Contentful, while the largest query answers in under 1 s.
  // Give up on a stalled one after 5 s, not the default 30 s, and allow more than the default 5 retries.
  timeout: 5_000,
  retryLimit: 10,
}), import.meta.env.PROD);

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