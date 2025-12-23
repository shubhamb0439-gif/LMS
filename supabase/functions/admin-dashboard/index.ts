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

    const { data: users } = await supabase
      .from("users")
      .select("*")
      .eq("role", "user")
      .eq("status", "approved");

    const { data: modules } = await supabase
      .from("modules")
      .select("id");

    const { data: attempts } = await supabase
      .from("quiz_attempts")
      .select("score");

    const avgScore = attempts && attempts.length > 0
      ? attempts.reduce((sum: number, a: any) => sum + a.score, 0) / attempts.length
      : 0;

    const goldCount = users?.filter((u: any) => u.ranking_tier === "gold").length || 0;
    const silverCount = users?.filter((u: any) => u.ranking_tier === "silver").length || 0;
    const bronzeCount = users?.filter((u: any) => u.ranking_tier === "bronze").length || 0;

    const topUsers = users
      ?.sort((a: any, b: any) => (b.total_points || 0) - (a.total_points || 0))
      .slice(0, 3) || [];

    const stats = {
      totalUsers: users?.length || 0,
      totalModules: modules?.length || 0,
      averageScore: avgScore,
      goldUsers: goldCount,
      silverUsers: silverCount,
      bronzeUsers: bronzeCount,
      topUsers,
    };

    return new Response(
      JSON.stringify({ stats }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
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