import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Admin-Token",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const adminToken = req.headers.get("X-Admin-Token");

    if (!adminToken) {
      return new Response(
        JSON.stringify({ error: "Admin token required" }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    let tokenData;
    try {
      tokenData = JSON.parse(atob(adminToken));
      if (tokenData.exp < Date.now()) {
        throw new Error("Token expired");
      }
      if (tokenData.role !== "admin") {
        throw new Error("Not an admin");
      }
    } catch (e) {
      return new Response(
        JSON.stringify({ error: "Invalid admin token" }),
        {
          status: 401,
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

    if (req.method === "GET") {
      const url = new URL(req.url);
      const action = url.searchParams.get("action");
      const module_id = url.searchParams.get("module_id");

      if (action === "get_quiz" && module_id) {
        const { data: quiz, error } = await supabase
          .from("quizzes")
          .select("*")
          .eq("module_id", module_id)
          .maybeSingle();

        if (error) throw error;

        return new Response(
          JSON.stringify({ quiz }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }

      const { data: modules, error } = await supabase
        .from("modules")
        .select("*")
        .order("order_index", { ascending: true });

      if (error) throw error;

      return new Response(
        JSON.stringify({ modules }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    if (req.method === "POST") {
      const { action, moduleId, title, description, order_index, deadline_days, quiz, passing_score } = await req.json();

      if (action === "create") {
        const { data, error } = await supabase
          .from("modules")
          .insert([{
            title,
            description,
            deadline_days,
            created_by: tokenData.id,
            order_index: order_index || 0,
          }])
          .select()
          .single();

        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true, module: data }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      } else if (action === "delete") {
        const { error } = await supabase
          .from("modules")
          .delete()
          .eq("id", moduleId);

        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      } else if (action === "update") {
        const { error } = await supabase
          .from("modules")
          .update({ title, description })
          .eq("id", moduleId);

        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      } else if (action === "save_quiz") {
        const { error } = await supabase
          .from("quizzes")
          .upsert([{
            module_id: moduleId,
            questions: quiz,
            passing_score: passing_score || 70,
          }], { onConflict: 'module_id' });

        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      } else {
        return new Response(
          JSON.stringify({ error: "Invalid action" }),
          {
            status: 400,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }
    }

    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      {
        status: 405,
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