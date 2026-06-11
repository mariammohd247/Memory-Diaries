import { NextRequest } from "next/server";

const THEME_STYLES: Record<string, string> = {
  adventure:
    "brave heroic adventurer child, explorer outfit, golden sunset background, dynamic action pose, vibrant watercolor storybook illustration",
  fantasy:
    "magical fairy tale child hero, flowing magical outfit with sparkles, enchanted forest background, glowing aura, soft dreamy watercolor illustration",
  comedy:
    "cheerful cartoonish child, exaggerated happy expression, bright colorful outfit, playful comic book illustration style, bold outlines",
  "sci-fi":
    "young space explorer child, futuristic astronaut suit, colorful neon galaxy background, digital painting illustration, sleek sci-fi style",
  horror:
    "cute friendly spooky child hero, Halloween-themed outfit, friendly haunted backdrop, soft glowing colors, Goosebumps-style friendly illustration",
};

function detectMimeType(base64: string): string {
  if (base64.startsWith("/9j/")) return "image/jpeg";
  if (base64.startsWith("iVBOR")) return "image/png";
  if (base64.startsWith("R0lGO")) return "image/gif";
  if (base64.startsWith("UklGR")) return "image/webp";
  return "image/png";
}

export async function POST(req: NextRequest) {
  try {
    const { imageBase64, theme, childName } = await req.json();

    if (!imageBase64 || !theme || !childName) {
      return Response.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Step 1 — use Claude vision to describe the child's appearance
    const descRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_ANIMATE_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://memory-diaries.app",
        "X-Title": "Memory Diaries",
      },
      body: JSON.stringify({
        model: "anthropic/claude-haiku-4-5",
        max_tokens: 200,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: `data:${detectMimeType(imageBase64)};base64,${imageBase64}` },
              },
              {
                type: "text",
                text: `Describe this child's appearance in one concise sentence for use as a character prompt: hair color and style, approximate age, skin tone, and any notable features. Do not include their name or any identifying information. Example format: "a young child with curly red hair, fair skin, bright blue eyes, and a big smile". Reply with ONLY the description sentence, nothing else.`,
              },
            ],
          },
        ],
      }),
    });

    let childDescription = `a young child named ${childName}`;
    if (descRes.ok) {
      const descData = await descRes.json();
      const desc = descData.choices?.[0]?.message?.content?.trim();
      if (desc) childDescription = desc;
    }

    // Step 2 — generate a themed illustrated character based on the description
    const themeStyle = THEME_STYLES[theme] ?? THEME_STYLES.adventure;
    const imagePrompt = `Children's storybook character illustration: ${childDescription}, depicted as a ${themeStyle}. The character is the hero of the story. High quality, expressive, charming, safe for children, G-rated, warm colors, centered composition, no text.`;

    const imgRes = await fetch("https://openrouter.ai/api/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_ANIMATE_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://memory-diaries.app",
        "X-Title": "Memory Diaries",
      },
      body: JSON.stringify({
        model: "black-forest-labs/flux-schnell",
        prompt: imagePrompt,
        n: 1,
        size: "512x512",
      }),
    });

    if (!imgRes.ok) {
      console.error("Avatar generation failed:", imgRes.status, await imgRes.text());
      return Response.json({ error: "Image generation failed" }, { status: 500 });
    }

    const imgData = await imgRes.json();
    const item = imgData.data?.[0];
    if (!item) return Response.json({ error: "No image returned" }, { status: 500 });

    const url = item.url ?? (item.b64_json ? `data:image/png;base64,${item.b64_json}` : null);
    if (!url) return Response.json({ error: "No image URL" }, { status: 500 });

    return Response.json({ url });
  } catch (err) {
    console.error("animate-avatar error:", err);
    return Response.json({ error: "Failed to animate avatar" }, { status: 500 });
  }
}
