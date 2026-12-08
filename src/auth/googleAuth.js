/**
 * Verifies a Google Identity Services ID token (JWT credential) via Google's tokeninfo endpoint.
 */
export async function verifyGoogleIdToken(idToken, expectedClientId) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Google credential token.');
  }
  if (!expectedClientId) {
    throw new Error('GOOGLE_CLIENT_ID is not configured on the server.');
  }

  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
    { signal: AbortSignal.timeout(10000) }
  );

  if (!res.ok) {
    throw new Error('Invalid or expired Google Sign-In token.');
  }

  const payload = await res.json();
  const validIssuer =
    payload.iss === 'https://accounts.google.com' || payload.iss === 'accounts.google.com';
  const emailVerified = payload.email_verified === true || payload.email_verified === 'true';

  if (!validIssuer || payload.aud !== expectedClientId || !emailVerified || !payload.email) {
    throw new Error('Google Sign-In token verification failed.');
  }

  return {
    sub: payload.sub,
    email: String(payload.email).toLowerCase(),
    name: payload.name || payload.email.split('@')[0],
    picture: payload.picture || null
  };
}
