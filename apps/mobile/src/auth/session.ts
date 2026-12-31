// Access-token seam. Production will provide the Supabase session JWT here (Supabase Auth, trusted
// JWKS validated by the API). A token is never logged, stored outside secure storage, or sent anywhere
// except the Boundary API. The dev token below exists only in development builds against a local server
// (backend `python -m dev.token <name>`), never in a release build.
type TokenProvider = () => Promise<string | null>;

let provider: TokenProvider = async () => (__DEV__ ? ((typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_DEV_TOKEN : undefined) ?? null) : null);

export function setTokenProvider(p: TokenProvider): void {
  provider = p;
}

export function getAccessToken(): Promise<string | null> {
  return provider();
}
