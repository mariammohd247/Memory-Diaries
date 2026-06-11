import { NextRequest } from "next/server";

const THEME_STYLES: Record<string, string> = {
  adventure:
    "children's storybook adventure illustration, lush vibrant landscape, golden hour lighting, heroic action scene, detailed watercolor painting",
  fantasy:
    "magical fairy tale children's book illustration, sparkles and glowing light, enchanted whimsical setting, soft pastel watercolor, dreamy atmosphere",
  comedy:
    "funny children's cartoon book illustration, bright bold colors, exaggerated comic expressions, cheerful playful style, expressive characters",
  "sci-fi":
    "cute children's sci-fi storybook illustration, friendly colorful robots and spaceships, vibrant neon-lit futuristic world, digital painting style",
  horror:
    "cute friendly spooky Halloween children's book illustration, cartoonish ghosts and friendly monsters, soft moody lighting, Goosebumps-style, not scary",
};

async function generateImage(prompt: string, theme: string): Promise<string | null> {
  const style = THEME_STYLES[theme] ?? THEME_STYLES.adventure;
  const fullPrompt = `${prompt}. Art style: ${style}. Safe for children, G-rated, high quality storybook illustration, warm and inviting.`;

  try {
    const res = await fetch("https://openrouter.ai/api/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://memory-diaries.app",
        "X-Title": "Memory Diaries",
      },
      body: JSON.stringify({
        model: "black-forest-labs/flux-schnell",
        prompt: fullPrompt,
        n: 1,
        size: "1024x1024",
      }),
    });

    if (!res.ok) {
      console.error("OpenRouter image error:", res.status, await res.text());
      return null;
    }

    const data = await res.json();
    const item = data.data?.[0];
    if (!item) return null;
    if (item.url) return item.url;
    if (item.b64_json) return `data:image/png;base64,${item.b64_json}`;
    return null;
  } catch (err) {
    console.error("Image generation error:", err);
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { story, theme, childName } = await req.json();

    if (!story || !theme || !childName) {
      return Response.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Use Claude Haiku via OpenRouter to extract 3 vivid visual scenes
    const sceneRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://memory-diaries.app",
        "X-Title": "Memory Diaries",
      },
      body: JSON.stringify({
        model: "anthropic/claude-haiku-4-5",
        max_tokens: 600,
        messages: [
          {
            role: "user",
            content: `You are helping illustrate a children's story. Extract exactly 3 key visual moments from the story below — the opening scene, the central exciting moment, and the triumphant ending. For each, write a single vivid sentence describing what should be depicted (who is in the scene, what they are doing, the setting, and the mood/lighting).

Story:
"""
${story}
"""

Reply with ONLY a valid JSON array of exactly 3 strings. No explanation, no markdown fences:
["scene 1", "scene 2", "scene 3"]`,
          },
        ],
      }),
    });

    let scenes: string[] = [];

    if (sceneRes.ok) {
      const sceneData = await sceneRes.json();
      const raw = sceneData.choices?.[0]?.message?.content?.trim() ?? "";
      try {
        const match = raw.match(/\[[\s\S]*\]/);
        scenes = match ? (JSON.parse(match[0]) as string[]) : [];
      } catch {
        // intentionally empty
      }
    }

    if (!Array.isArray(scenes) || scenes.length < 3) {
      scenes = [
        `${childName} stands at the beginning of an exciting new journey, eyes wide with wonder`,
        `${childName} faces the biggest challenge of the story with incredible bravery and determination`,
        `${childName} celebrates their victory, surrounded by friends and joy, the happiest ending imaginable`,
      ];
    }

    // Generate all 3 images in parallel
    const imageUrls = await Promise.all(
      scenes.map((scene) =>
        generateImage(`A child named ${childName}: ${scene}`, theme)
      )
    );

    const images = scenes
      .map((caption, i) => ({ url: imageUrls[i], caption }))
      .filter((img) => img.url !== null);

    return Response.json({ images });
  } catch (err) {
    console.error("generate-images error:", err);
    return Response.json({ error: "Failed to generate images" }, { status: 500 });
  }
}
