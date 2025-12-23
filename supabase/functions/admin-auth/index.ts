import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: "Email and password are required" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: admin, error: adminError } = await supabase
      .from("admins")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (adminError || !admin) {
      return new Response(
        JSON.stringify({ error: "Invalid login credentials" }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashedPassword = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

    if (hashedPassword !== admin.password_hash) {
      return new Response(
        JSON.stringify({ error: "Invalid login credentials" }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const { data: existingUser } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    let userId = existingUser?.id;

    if (!existingUser) {
      const newUserId = crypto.randomUUID();

      const { error: authUserError } = await supabase.auth.admin.createUser({
        email: admin.email,
        password: crypto.randomUUID(),
        email_confirm: true,
        user_metadata: {
          full_name: admin.full_name,
          role: "admin",
        },
      });

      if (authUserError) {
        return new Response(
          JSON.stringify({ error: "Failed to create auth user", details: authUserError.message }),
          {
            status: 500,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }

      const { data: authUser } = await supabase.auth.admin.listUsers();
      const createdAuthUser = authUser?.users.find(u => u.email === admin.email);

      if (!createdAuthUser) {
        return new Response(
          JSON.stringify({ error: "Failed to retrieve created auth user" }),
          {
            status: 500,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }

      const { data: newUser, error: insertError } = await supabase
        .from("users")
        .insert({
          id: createdAuthUser.id,
          email: admin.email,
          full_name: admin.full_name,
          role: "admin",
          status: "approved",
        })
        .select()
        .single();

      if (insertError) {
        return new Response(
          JSON.stringify({ error: "Failed to create user record", details: insertError.message }),
          {
            status: 500,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }

      userId = newUser.id;
    } else if (existingUser.role !== "admin" || existingUser.status !== "approved") {
      await supabase
        .from("users")
        .update({ role: "admin", status: "approved" })
        .eq("id", existingUser.id);
    }

    const token = btoa(JSON.stringify({
      id: userId,
      email: admin.email,
      role: "admin",
      exp: Date.now() + (7 * 24 * 60 * 60 * 1000),
    }));

    return new Response(
      JSON.stringify({
        success: true,
        user: {
          id: userId,
          email: admin.email,
          full_name: admin.full_name,
          role: "admin",
          status: "approved",
        },
        token,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message || "Internal server error" }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});