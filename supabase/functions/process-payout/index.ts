import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  try {
    const { driver_id, amount, payment_method, notes, admin_id } = await req.json();
    
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // 1. Get pending earnings for this driver
    const { data: pendingEarnings, error: earningsErr } = await supabase
      .from("driver_earnings")
      .select("id, total_earning")
      .eq("driver_id", driver_id)
      .eq("status", "pending");

    if (earningsErr) throw earningsErr;

    const totalPending = pendingEarnings?.reduce((sum, e) => sum + parseFloat(e.total_earning), 0) || 0;

    // 2. Validate amount
    const payoutAmount = amount || totalPending;
    if (payoutAmount <= 0) {
      return new Response(
        JSON.stringify({ error: "No pending earnings to payout" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // 3. Create payout record
    const { data: payout, error: payoutErr } = await supabase
      .from("payouts")
      .insert({
        driver_id,
        amount: payoutAmount,
        payment_method: payment_method || "bank_transfer",
        notes: notes || `Payout of $${payoutAmount.toFixed(2)}`,
        status: "completed",
        created_by: admin_id
      })
      .select()
      .single();

    if (payoutErr) throw payoutErr;

    // 4. Mark earnings as paid
    const earningsIds = pendingEarnings?.map(e => e.id) || [];
    if (earningsIds.length > 0) {
      const { error: updateErr } = await supabase
        .from("driver_earnings")
        .update({ 
          status: "paid", 
          payout_id: payout.id,
          paid_at: new Date().toISOString()
        })
        .in("id", earningsIds);

      if (updateErr) throw updateErr;
    }

    return new Response(
      JSON.stringify({
        success: true,
        payout_id: payout.id,
        amount: payoutAmount,
        orders_count: earningsIds.length
      }),
      { headers: { "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("❌ Payout Error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});