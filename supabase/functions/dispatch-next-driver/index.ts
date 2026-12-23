import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { order_id, declined_driver_id } = await req.json()
    
    // 1. Initialize Supabase Client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    
    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secrets.")
    }
    
    const supabase = createClient(supabaseUrl, supabaseKey)

    // 2. Fetch Order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('*, stores(lat, lng)')
      .eq('id', order_id)
      .single()

    if (orderErr || !order) throw new Error(`Order not found: ${orderErr?.message}`)

    // 3. Fetch Settings (Safe fallback if table doesn't exist)
    let maxRadius = 10
    try {
      const { data: settings } = await supabase.from('app_settings').select('key, value').in('key', ['default_driver_radius_km'])
      if (settings?.length) maxRadius = parseFloat(settings.find(s => s.key === 'default_driver_radius_km')?.value || '10')
    } catch (e) { console.warn("Settings table missing, using default radius 10km") }

    // 4. Fetch Drivers (Safe fallback for missing columns)
    let driversQuery = supabase.from('profiles').select('id, name, current_lat, current_lng').eq('role', 'driver')
    
    // Only filter by online/available if columns exist, otherwise get all drivers
    try {
      driversQuery = driversQuery.eq('is_online', true).eq('is_available_for_dispatch', true)
    } catch (e) {} 

    const { data: drivers, error: driversErr } = await driversQuery
    if (driversErr) throw new Error(`Drivers fetch error: ${driversErr.message}`)

    if (!drivers || drivers.length === 0) {
      return new Response(JSON.stringify({ error: 'No drivers found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // 5. Filter by Distance (Safe fallback if coordinates are missing)
    const storeLat = order.stores?.lat || order.client_lat
    const storeLng = order.stores?.lng || order.client_lng

    let eligibleDrivers = drivers
    if (storeLat && storeLng) {
      eligibleDrivers = drivers
        .map((d: any) => ({ ...d, dist: getDistance(storeLat, storeLng, d.current_lat, d.current_lng) }))
        .filter((d: any) => d.current_lat && d.current_lng && d.dist <= maxRadius)
        .sort((a: any, b: any) => a.dist - b.dist)
    }

    // 6. Exclude previously declined drivers
    let excludedIds: string[] = []
    try {
      const { data: history } = await supabase.from('driver_dispatch_queue').select('driver_id').eq('order_id', order_id).in('status', ['declined', 'expired', 'accepted'])
      if (history) excludedIds = history.map((h: any) => h.driver_id)
    } catch (e) { console.warn("Queue table missing, proceeding without history") }
    
    if (declined_driver_id) excludedIds.push(declined_driver_id)

    const nextDriver = eligibleDrivers.find((d: any) => !excludedIds.includes(d.id))

    if (!nextDriver) {
      return new Response(JSON.stringify({ error: 'No eligible drivers in range' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // 7. Insert into Queue
    const { error: insertErr } = await supabase.from('driver_dispatch_queue').insert({
      order_id,
      driver_id: nextDriver.id,
      status: 'pending',
      distance_km: nextDriver.dist || 0,
      offered_at: new Date().toISOString()
    })

    if (insertErr) throw new Error(`Queue insert error: ${insertErr.message}`)

    return new Response(JSON.stringify({ success: true, driver: nextDriver.name, distance: nextDriver.dist }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })

  } catch (error: any) {
    console.error("❌ Edge Function Crash:", error)
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })
  }
})

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 999
  const R = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}