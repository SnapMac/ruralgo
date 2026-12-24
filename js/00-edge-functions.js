// ==========================================
// 🌐 UNIVERSAL EDGE FUNCTION CALLER
// Works in local dev, staging, and production
// ==========================================

/**
 * Resolves the Supabase base URL from the existing client.
 * Tries multiple strategies to be robust across supabase-js versions.
 */
function getSupabaseBaseUrl() {
  // Strategy 1: Global constant (most apps define this at bootstrap)
  if (typeof window !== 'undefined' && window.SUPABASE_URL) {
    return window.SUPABASE_URL;
  }

  // Strategy 2: Extract from supabaseClient internals (v2)
  if (supabaseClient?.auth?.storage?.key) {
    // The storage key is usually the project URL
    const key = supabaseClient.auth.storage.key;
    if (key.startsWith('http')) return key;
  }

  // Strategy 3: Parse from a known fetch call pattern
  if (supabaseClient?.rest?.url) {
    return supabaseClient.rest.url.replace(/\/rest\/v1$/, '');
  }

  // Strategy 4: Hardcoded fallback (replace with your project URL)
  console.warn('⚠️ Could not detect Supabase URL, using fallback');
  return 'https://abibgnvtgleonfzvcbzm.supabase.co';
}

/**
 * Gets the best available auth token:
 * - User session token (if logged in)
 * - Anon key (fallback)
 */
async function getAuthToken() {
  try {
    const { data } = await supabaseClient.auth.getSession();
    if (data?.session?.access_token) return data.session.access_token;
  } catch (e) {
    // Ignore — fall back to anon key
  }
  // Fallback: anon key (usually exposed as supabaseKey on the client)
  return supabaseClient?.supabaseKey || supabaseClient?.auth?.storage?.key || '';
}

/**
 * Universal Edge Function caller.
 * @param {string} functionName - Name of the function (e.g., 'dispatch-next-driver')
 * @param {object} body - Request body
 * @param {object} options - Optional: { method, headers, timeout }
 * @returns {{ data: any, error: any }}
 */
async function callEdgeFunction(functionName, body, options = {}) {
  const baseUrl = getSupabaseBaseUrl();
  const url = `${baseUrl}/functions/v1/${functionName}`;
  const token = await getAuthToken();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeout || 15000); // 15s default

  try {
    const res = await fetch(url, {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...(options.headers || {})
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });

    clearTimeout(timeout);

    // Try to parse JSON, fall back to text
    let data;
    const text = await res.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }

    if (!res.ok) {
      console.error(`❌ Edge Function ${functionName} failed (${res.status}):`, data);
      return { data: null, error: data || { message: `HTTP ${res.status}` } };
    }

    return { data, error: null };
  } catch (e) {
    clearTimeout(timeout);
    if (e.name === 'AbortError') {
      console.error(`⏰ Edge Function ${functionName} timed out`);
      return { data: null, error: { message: 'Request timed out' } };
    }
    console.error(`❌ Edge Function ${functionName} network error:`, e);
    return { data: null, error: { message: e.message || 'Network error' } };
  }
}