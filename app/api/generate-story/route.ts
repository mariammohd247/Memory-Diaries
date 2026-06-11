import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const THEME_INSTRUCTIONS: Record<string, string> = {
  adventure: "Write a thrilling adventure story full of exploration, bravery, exciting discoveries, and overcoming challenges. Include vivid landscapes, suspenseful moments, and a triumphant resolution.",
  fantasy: "Write a magical fantasy story with enchanting creatures, spells, fairy tale settings, and wonder. Include whimsical details, a magical quest or problem to solve, and a heartwarming magical ending.",
  comedy: "Write a hilarious and lighthearted comedy story full of funny misunderstandings, silly mishaps, playful humor appropriate for children, and lots of laughter. Keep it joyful and fun throughout.",
  "sci-fi": "Write an imaginative sci-fi story set in the future or space with robots, spaceships, amazing technology, and scientific discoveries. Make it exciting and wonder-filled while keeping it child-friendly.",
  horror: "Write a spooky but child-friendly story (no real terror or trauma) with mysterious shadows, funny monsters, silly scares, and a safe resolution. Think Goosebumps-style fun scares that end happily.",
};

export async function POST(req: NextRequest) {
  try {
    const { childName, childAge, theme, storyPrompt, imageBase64 } = await req.json();

    if (!childName || !theme || !storyPrompt) {
      return Response.json({ error: "Missing required fields" }, { status: 400 });
    }

    const themeInstruction = THEME_INSTRUCTIONS[theme] || THEME_INSTRUCTIONS.adventure;
    const ageContext = childAge ? ` who is ${childAge} years old` : "";

    const systemPrompt = `You are a gifted children's storyteller who transforms real daily events into enchanting, memorable stories. Your stories are:
- Vivid and immersive with rich sensory details
- Age-appropriate and heartwarming
- Full of personality — the child is always the brave, clever, wonderful hero
- Written in flowing paragraphs (not bullet points)
- Between 400-600 words
- Structured with a clear beginning, middle, and magical ending

${themeInstruction}

Always use the child's actual name and weave in real details from their day to make the story feel personal and special. End with a moment that makes both parent and child smile.`;

    const userContent: Anthropic.MessageParam["content"] = [];

    if (imageBase64) {
      userContent.push({
        type: "image",
        source: {
          type: "base64",
          media_type: "image/jpeg",
          data: imageBase64,
        },
      });
      userContent.push({
        type: "text",
        text: `The image above shows the child named ${childName}${ageContext}. Use this to inspire vivid descriptions of the main character's appearance and personality in the story.

Here is what happened in ${childName}'s day:

${storyPrompt}

Please transform this into a beautiful ${theme} story where ${childName} is the hero. Make it magical, personal, and unforgettable.`,
      });
    } else {
      userContent.push({
        type: "text",
        text: `Here is what happened in ${childName}'s day (${childName}${ageContext}):

${storyPrompt}

Please transform this into a beautiful ${theme} story where ${childName} is the hero. Make it magical, personal, and unforgettable.`,
      });
    }

    const stream = await client.messages.stream({
      model: "claude-opus-4-8",
      max_tokens: 1024,
      thinking: { type: "adaptive" },
      system: systemPrompt,
      messages: [{ role: "user", content: userContent }],
    });

    const encoder = new TextEncoder();

    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (
              event.type === "content_block_delta" &&
              event.delta.type === "text_delta"
            ) {
              const data = JSON.stringify({ text: event.delta.text });
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            }
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error("Story generation error:", err);
    return Response.json(
      { error: "Failed to generate story. Please try again." },
      { status: 500 }
    );
  }
}
