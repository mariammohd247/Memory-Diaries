"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Image from "next/image";

const THEMES = [
  { id: "adventure", label: "🗺️ Adventure", color: "#f59e0b", bg: "#fef3c7", selected: "#d97706" },
  { id: "fantasy",   label: "🧚 Fantasy",   color: "#8b5cf6", bg: "#ede9fe", selected: "#7c3aed" },
  { id: "comedy",    label: "😄 Comedy",    color: "#10b981", bg: "#d1fae5", selected: "#059669" },
  { id: "sci-fi",    label: "🚀 Sci-Fi",    color: "#3b82f6", bg: "#dbeafe", selected: "#2563eb" },
  { id: "horror",    label: "🕷️ Horror",    color: "#ef4444", bg: "#fee2e2", selected: "#dc2626" },
];

const STARS = Array.from({ length: 120 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 2.5 + 0.5,
  duration: Math.random() * 4 + 2,
  delay: Math.random() * 5,
}));

const SPARKLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 0.8 + 0.6,
  duration: Math.random() * 5 + 4,
  delay: Math.random() * 6,
  symbol: ["✦", "✧", "⋆", "✨", "⭐", "💫"][Math.floor(Math.random() * 6)],
}));

export default function Home() {
  const [childName, setChildName] = useState("");
  const [childAge, setChildAge] = useState("");
  const [selectedTheme, setSelectedTheme] = useState("");
  const [storyPrompt, setStoryPrompt] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [story, setStory] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);

  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setImagePreview(result);
      setImageBase64(result.split(",")[1]);
    };
    reader.readAsDataURL(file);
  }, []);

  const generateStory = useCallback(async () => {
    if (!childName.trim() || !storyPrompt.trim() || !selectedTheme) {
      setError("Please fill in the child's name, choose a theme, and write their story.");
      return;
    }
    setError("");
    setStory("");
    setIsGenerating(true);

    try {
      const res = await fetch("/api/generate-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          childName: childName.trim(),
          childAge: childAge.trim(),
          theme: selectedTheme,
          storyPrompt: storyPrompt.trim(),
          imageBase64,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate story");
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") break;
            try {
              const parsed = JSON.parse(data);
              if (parsed.text) {
                accumulated += parsed.text;
                setStory(accumulated);
              }
            } catch {
              // skip malformed chunks
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  }, [childName, childAge, selectedTheme, storyPrompt, imageBase64]);

  useEffect(() => {
    if (story && storyRef.current) {
      storyRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [story]);

  const themeObj = THEMES.find((t) => t.id === selectedTheme);

  return (
    <main className="night-sky min-h-screen" style={{ fontFamily: "var(--font-lato), sans-serif" }}>
      {/* Stars */}
      {STARS.map((s) => (
        <div
          key={s.id}
          className="star"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: s.size,
            height: s.size,
            "--duration": `${s.duration}s`,
            "--delay": `${s.delay}s`,
          } as React.CSSProperties}
        />
      ))}

      {/* Sparkles */}
      {SPARKLES.map((sp) => (
        <div
          key={sp.id}
          className="sparkle"
          style={{
            left: `${sp.x}%`,
            top: `${sp.y}%`,
            "--duration": `${sp.duration}s`,
            "--delay": `${sp.delay}s`,
            "--size": `${sp.size}rem`,
          } as React.CSSProperties}
        >
          {sp.symbol}
        </div>
      ))}

      {/* Page content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-start px-4 py-10">

        {/* Header */}
        <div className="text-center mb-10">
          <div className="text-5xl mb-3 select-none">✨📖✨</div>
          <h1
            className="text-5xl md:text-6xl font-black mb-3"
            style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              background: "linear-gradient(135deg, #e2c97e 0%, #f5d78e 40%, #c8a9fa 70%, #a78bfa 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              letterSpacing: "-0.01em",
            }}
          >
            Memory Diaries
          </h1>
          <p className="text-purple-200 text-lg tracking-wide">
            Transform your child&apos;s day into an enchanting story ✦
          </p>
        </div>

        {/* Diary card */}
        <div
          className="diary-page diary-lines w-full max-w-2xl pt-10 pb-12"
          style={{ paddingLeft: "76px", paddingRight: "32px" }}
        >
          {/* Date header */}
          <div className="mb-8 text-right pr-2">
            <span
              className="text-sm italic"
              style={{ color: "#8b7355", fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {new Date().toLocaleDateString("en-US", {
                weekday: "long", year: "numeric", month: "long", day: "numeric",
              })}
            </span>
          </div>

          <h2
            className="text-2xl font-bold mb-8"
            style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              color: "#3d2b1f",
              borderBottom: "1px solid rgba(150,120,80,0.3)",
              paddingBottom: "8px",
            }}
          >
            Dear Diary…
          </h2>

          {/* Child name */}
          <div className="mb-5">
            <label className="block text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#7c5c3e" }}>
              Child&apos;s Name *
            </label>
            <input
              type="text"
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder="e.g. Emma, Noah, Lily…"
              className="magic-input w-full px-4 py-2.5 text-sm"
            />
          </div>

          {/* Child age */}
          <div className="mb-5">
            <label className="block text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#7c5c3e" }}>
              Child&apos;s Age
            </label>
            <input
              type="number"
              value={childAge}
              onChange={(e) => setChildAge(e.target.value)}
              placeholder="e.g. 5"
              min={1}
              max={18}
              className="magic-input w-32 px-4 py-2.5 text-sm"
            />
          </div>

          {/* Theme selection */}
          <div className="mb-5">
            <label className="block text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#7c5c3e" }}>
              Story Theme *
            </label>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTheme(t.id)}
                  className={`theme-btn px-4 py-2 ${selectedTheme === t.id ? "selected" : ""}`}
                  style={{
                    background: selectedTheme === t.id ? t.selected : t.bg,
                    color: selectedTheme === t.id ? "white" : t.selected,
                    border: `2px solid ${selectedTheme === t.id ? t.selected : "transparent"}`,
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Image upload */}
          <div className="mb-5">
            <label className="block text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#7c5c3e" }}>
              Child&apos;s Photo{" "}
              <span className="normal-case font-normal text-xs" style={{ color: "#a08060" }}>
                (optional — appears in your story ✨)
              </span>
            </label>
            <div className="flex items-center gap-4">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                style={{
                  background: "linear-gradient(135deg, #c8a9fa, #a78bfa)",
                  color: "white",
                }}
              >
                📷 Upload Photo
              </button>
              {imagePreview && (
                <div className="relative">
                  <div
                    className="avatar-ring rounded-full overflow-hidden"
                    style={{ width: 56, height: 56 }}
                  >
                    <Image
                      src={imagePreview}
                      alt="Child preview"
                      width={56}
                      height={56}
                      className="object-cover w-full h-full"
                    />
                  </div>
                  <button
                    onClick={() => { setImagePreview(null); setImageBase64(null); }}
                    className="absolute -top-1 -right-1 text-white rounded-full flex items-center justify-center text-xs"
                    style={{ background: "#ef4444", width: 20, height: 20 }}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
          </div>

          {/* Story prompt */}
          <div className="mb-7">
            <label className="block text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#7c5c3e" }}>
              What happened today? *
            </label>
            <textarea
              value={storyPrompt}
              onChange={(e) => setStoryPrompt(e.target.value)}
              placeholder={`Tell me about ${childName || "your child"}'s day… What did they do? Who did they meet? What made them laugh or feel brave? Every little detail makes the magic happen! ✨`}
              rows={6}
              className="magic-input w-full px-4 py-3 text-sm resize-none"
              style={{ lineHeight: "1.7" }}
            />
            <div className="text-right mt-1 text-xs" style={{ color: "#b09070" }}>
              {storyPrompt.length} characters
            </div>
          </div>

          {/* Error */}
          {error && (
            <div
              className="mb-5 px-4 py-3 rounded-lg text-sm"
              style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5" }}
            >
              {error}
            </div>
          )}

          {/* Generate button */}
          <div className="flex justify-center">
            <button
              onClick={generateStory}
              disabled={isGenerating}
              className="generate-btn px-10 py-4 text-base"
            >
              {isGenerating ? (
                <span className="flex items-center gap-3">
                  <span className="flex gap-1">
                    <span className="loading-dot w-2 h-2 bg-white rounded-full inline-block" />
                    <span className="loading-dot w-2 h-2 bg-white rounded-full inline-block" />
                    <span className="loading-dot w-2 h-2 bg-white rounded-full inline-block" />
                  </span>
                  Weaving your story…
                </span>
              ) : (
                "✨ Create My Story ✨"
              )}
            </button>
          </div>
        </div>

        {/* Generated story */}
        {story && (
          <div ref={storyRef} className="w-full max-w-2xl mt-8">
            <div
              className="diary-page pt-8 pb-10 story-reveal"
              style={{ paddingLeft: "76px", paddingRight: "32px" }}
            >
              {/* Story header */}
              <div
                className="flex items-center gap-3 mb-6 pb-4"
                style={{ borderBottom: "1px solid rgba(150,120,80,0.3)" }}
              >
                {imagePreview && (
                  <div
                    className="avatar-ring rounded-full overflow-hidden flex-shrink-0"
                    style={{ width: 52, height: 52 }}
                  >
                    <Image
                      src={imagePreview}
                      alt={childName}
                      width={52}
                      height={52}
                      className="object-cover w-full h-full"
                    />
                  </div>
                )}
                <div>
                  <h3
                    className="text-xl font-bold"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#3d2b1f" }}
                  >
                    {childName}&apos;s{" "}
                    <span style={{ color: themeObj?.selected || "#7c3aed" }}>
                      {themeObj?.label.split(" ").slice(1).join(" ")} Story
                    </span>
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: "#8b7355" }}>
                    ✦ A magical tale crafted just for you ✦
                  </p>
                </div>
              </div>

              {/* Story text */}
              <div
                className="story-result px-5 py-5 text-sm leading-loose"
                style={{ fontFamily: "Georgia, serif" }}
              >
                {story}
              </div>

              {/* Story footer */}
              <div
                className="mt-6 pt-4 flex items-center justify-between"
                style={{ borderTop: "1px solid rgba(150,120,80,0.2)" }}
              >
                <span className="text-xs italic" style={{ color: "#8b7355" }}>
                  ✦ The End ✦
                </span>
                <button
                  onClick={() => navigator.clipboard.writeText(story)}
                  className="text-xs px-3 py-1.5 rounded-full font-semibold transition-all hover:opacity-80"
                  style={{ background: "linear-gradient(135deg, #c8a9fa, #a78bfa)", color: "white" }}
                >
                  📋 Copy Story
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <p className="mt-12 text-xs text-center" style={{ color: "rgba(200,170,240,0.4)" }}>
          ✦ Memory Diaries — Where every day becomes a fairy tale ✦
        </p>
      </div>
    </main>
  );
}
