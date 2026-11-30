// @ts-ignore Deno resolves URL imports at runtime; TypeScript language servers may not.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
// @ts-ignore Deno resolves URL imports at runtime; TypeScript language servers may not.
import Stripe from "https://esm.sh/stripe@13.6.0?target=deno";
// @ts-ignore Deno resolves URL imports at runtime; TypeScript language servers may not.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
};

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

serve(async (req: Request) => {
  // Gérer les requêtes préflight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { 
      headers: { 
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      } 
    });
  }

  try {
    const { amount, userId, userEmail } = await req.json();

    if (!amount || !userId) {
      return new Response(JSON.stringify({ error: "Le montant et l'ID utilisateur sont requis" }), {
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        status: 400,
      });
    }

    const origin = req.headers.get('origin') || 'http://127.0.0.1:5500';

    // Créer la session de paiement Stripe
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "cad",
            product_data: {
              name: "Recharge de portefeuille RuralGo",
              description: `Crédit de ${amount} $ pour le compte client`,
            },
            unit_amount: Math.round(amount * 100), // Stripe utilise les cents
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${origin}/?payment_success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?payment_canceled=true`,
      metadata: {
        userId: userId,
        amount: amount.toString(),
      },
      customer_email: userEmail || undefined,
    });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      status: 200,
    });
  } catch (error) {
    console.error("Erreur lors de la création de la session Stripe:", error);
    return new Response(JSON.stringify({ error: error.message || "Erreur interne" }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      status: 500,
    });
  }
});