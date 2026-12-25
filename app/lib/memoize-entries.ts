type EntriesClient = { getEntries: (query?: any) => Promise<any> };

// Prerendering runs every loader twice per page (HTML and .data) in one process, so without this the
// same queries go to Contentful again for each page. Off in dev, where edits must show on reload.
export function memoizeEntries<T extends EntriesClient>(client: T, enabled: boolean): T {
  if (!enabled) return client;
  const responses = new Map<string, Promise<any>>();
  const getEntries = client.getEntries.bind(client);
  client.getEntries = (query?: any) => {
    const key = JSON.stringify(query);
    let response = responses.get(key);
    if (!response) {
      response = getEntries(query);
      responses.set(key, response);
      response.catch(() => responses.delete(key));
    }
    return response;
  };
  return client;
}
