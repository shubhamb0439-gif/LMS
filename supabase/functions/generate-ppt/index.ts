import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface GeneratePPTRequest {
  subModuleId: string;
  content: string;
  description?: string;
  gammaApiKey?: string;
}

async function pollForCompletion(generationId: string, gammaApiKey: string, supabase: any, subModuleId: string, content: string, description?: string) {
  let attempts = 0;
  const maxAttempts = 40;

  while (attempts < maxAttempts) {
    await new Promise((resolve) => setTimeout(resolve, 5000));

    try {
      const statusResponse = await fetch(
        `https://public-api.gamma.app/v1.0/generations/${generationId}`,
        {
          headers: {
            "X-API-KEY": gammaApiKey,
            "accept": "application/json",
          },
        }
      );

      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        console.log(`Background check attempt ${attempts + 1}:`, statusData.status);

        if (statusData.status === "completed" && statusData.webUrl) {
          await supabase
            .from("sub_modules")
            .update({
              ppt_url: statusData.webUrl,
              ppt_description: description || content.substring(0, 500),
              ppt_generated_at: new Date().toISOString(),
            })
            .eq("id", subModuleId);
          
          console.log("PPT generation completed successfully");
          return;
        } else if (statusData.status === "failed") {
          console.error("PPT generation failed");
          return;
        }
      }
    } catch (error) {
      console.error("Error checking status:", error);
    }

    attempts++;
  }

  console.error("PPT generation timed out after background polling");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { subModuleId, content, description, gammaApiKey: providedApiKey }: GeneratePPTRequest = await req.json();

    const gammaApiKey = providedApiKey || Deno.env.get("GAMMA_AI_API_KEY");

    if (!gammaApiKey) {
      throw new Error("GAMMA_AI_API_KEY not configured. Please provide API key or configure it in Supabase secrets.");
    }

    if (!subModuleId || !content) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: subModuleId and content" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("Starting PPT generation for sub-module:", subModuleId);

    const gammaResponse = await fetch("https://public-api.gamma.app/v1.0/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": gammaApiKey,
      },
      body: JSON.stringify({
        inputText: content,
        textMode: "generate",
        format: "presentation",
        numCards: 10,
      }),
    });

    if (!gammaResponse.ok) {
      const errorText = await gammaResponse.text();
      console.error("Gamma AI API error:", errorText);
      throw new Error(`Gamma AI API error: ${gammaResponse.status} - ${errorText}`);
    }

    const gammaData = await gammaResponse.json();
    console.log("Gamma AI initial response:", gammaData);

    const generationId = gammaData.generationId;
    if (!generationId) {
      throw new Error("No generation ID returned from Gamma AI");
    }

    if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) {
      EdgeRuntime.waitUntil(
        pollForCompletion(generationId, gammaApiKey, supabase, subModuleId, content, description)
      );
    } else {
      pollForCompletion(generationId, gammaApiKey, supabase, subModuleId, content, description);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "PPT generation started. It will be available in 2-3 minutes.",
        generationId: generationId,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error generating PPT:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error occurred",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
