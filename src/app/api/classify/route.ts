import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isValidCategory, validateImageFile } from "@/lib/validation";
import type { AIClassificationResult } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { available: false, reason: "Authentication required." },
          { status: 401 }
        );
      }
    }

    const formData = await request.formData();
    const file = formData.get("image");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { available: false, reason: "No image file provided." },
        { status: 400 }
      );
    }

    const imageError = validateImageFile({ type: file.type, size: file.size });
    if (imageError) {
      return NextResponse.json(
        { available: false, reason: imageError },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      const result: AIClassificationResult = {
        available: false,
        reason:
          "AI classification is not configured (GEMINI_API_KEY missing). Please select a waste category manually.",
      };
      return NextResponse.json(result, { status: 200 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64Data = buffer.toString("base64");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: 'Classify the dominant waste in this image into exactly one of: "plastic", "organic", "paper", "mixed", "other". Respond ONLY with compact JSON: {"category":"<value>","confidence":<0.0-1.0>}.',
                  },
                  {
                    inline_data: {
                      mime_type: file.type,
                      data: base64Data,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!response.ok) {
        return NextResponse.json({
          available: false,
          reason: `Classification provider returned status ${response.status}. Please select the category manually.`,
        } satisfies AIClassificationResult);
      }

      const payload = await response.json();
      const rawText =
        payload?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

      const parsed = JSON.parse(rawText) as {
        category?: string;
        confidence?: number;
      };

      if (!parsed.category || !isValidCategory(parsed.category)) {
        return NextResponse.json({
          available: false,
          reason:
            "AI response was uncertain. Please select the waste category manually.",
        } satisfies AIClassificationResult);
      }

      const confidence =
        typeof parsed.confidence === "number" &&
        parsed.confidence >= 0 &&
        parsed.confidence <= 1
          ? Number(parsed.confidence.toFixed(3))
          : 0.5;

      return NextResponse.json({
        available: true,
        category: parsed.category,
        confidence,
      } satisfies AIClassificationResult);
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return NextResponse.json({
      available: false,
      reason:
        "AI classification service is currently unavailable. Please select the category manually.",
    } satisfies AIClassificationResult);
  }
}
