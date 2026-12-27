// ==========================================
// 🌐 UNIVERSAL EDGE FUNCTION CALLER
// Works in local dev, staging, and production
// ==========================================

/**
 * Resolves the Supabase base URL robustly across all environments.
 */
function getSupabaseBaseUrl() {
  // Strategy 1: Check global variable (works if defined in 01-config.js)
  if (typeof SUPABASE_URL !== 'undefined') {
    return SUPABASE_URL;
  }
  
  // Strategy 2: Check window object explicitly
  if (typeof window !== 'undefined' && window.SUPABASE_URL) {
    return window.SUPABASE_URL;
  }

  // Strategy 3: Fail explicitly rather than returning a malformed URL
  console.error('❌ Could not detect Supabase URL. Ensure window.SUPABASE_URL is set in 01-config.js');
  throw new Error('Supabase URL is not configured');
}

/**
 * Gets the best available auth token:
 * - User session token (if logged in)
 * - Anon key (fallback for public/unauthenticated edge function calls)
 */
async function getAuthToken() {
  try {
    const { data } = await supabaseClient.auth.getSession();
    if (data?.session?.access_token) {
      return data.session.access_token;
    }
  } catch (e) {
    console.warn('⚠️ Error getting session, falling back to anon key:', e);
  }
  
  // Fallback: use the global anon key
  if (typeof SUPABASE_ANON_KEY !== 'undefined') {
    return SUPABASE_ANON_KEY;
  }
  if (typeof window !== 'undefined' && window.SUPABASE_ANON_KEY) {
    return window.SUPABASE_ANON_KEY;
  }
  
  console.error('❌ No auth token or anon key available');
  return '';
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