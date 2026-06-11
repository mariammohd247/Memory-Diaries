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

function makeStars() {
  return Array.from({ length: 120 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 2.5 + 0.5,
    duration: Math.random() * 4 + 2,
    delay: Math.random() * 5,
  }));
}

function makeSparkles() {
  return Array.from({ length: 18 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 0.8 + 0.6,
    duration: Math.random() * 5 + 4,
    delay: Math.random() * 6,
    symbol: ["✦", "✧", "⋆", "✨", "⭐", "💫"][Math.floor(Math.random() * 6)],
  }));
}

type SceneImage = { url: string; caption: string };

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
  const [sceneImages, setSceneImages] = useState<SceneImage[]>([]);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [animatedAvatar, setAnimatedAvatar] = useState<string | null>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [stars, setStars] = useState<ReturnType<typeof makeStars>>([]);
  const [sparkles, setSparkles] = useState<ReturnType<typeof makeSparkles>>([]);

  useEffect(() => {
    setStars(makeStars());
    setSparkles(makeSparkles());
  }, []);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef<HTMLDivElement>(null);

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
    setSceneImages([]);
    setAnimatedAvatar(null);
    setIsGenerating(true);

    let completedStory = "";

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
                completedStory += parsed.text;
                setStory(completedStory);
              }
            } catch {
              // skip malformed chunks
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      return;
    } finally {
      setIsGenerating(false);
    }

    // Story is done — kick off scene images + avatar animation in parallel
    if (completedStory) {
      setImagesLoading(true);
      if (imageBase64) setAvatarLoading(true);

      const [, avatarRes] = await Promise.allSettled([
        // Scene images
        fetch("/api/generate-images", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            story: completedStory,
            theme: selectedTheme,
            childName: childName.trim(),
          }),
        }).then(async (r) => {
          if (r.ok) {
            const { images } = await r.json() as { images: SceneImage[] };
            setSceneImages(images ?? []);
          }
          setImagesLoading(false);
        }).catch(() => setImagesLoading(false)),

        // Animated avatar (only if photo was uploaded)
        imageBase64
          ? fetch("/api/animate-avatar", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                imageBase64,
                theme: selectedTheme,
                childName: childName.trim(),
              }),
            }).then(async (r) => {
              if (r.ok) {
                const { url } = await r.json() as { url: string };
                if (url) setAnimatedAvatar(url);
              }
              setAvatarLoading(false);
            }).catch(() => setAvatarLoading(false))
          : Promise.resolve(),
      ]);

      void avatarRes; // allSettled result unused — state already set above
    }
  }, [childName, childAge, selectedTheme, storyPrompt, imageBase64]);

  useEffect(() => {
    if (story && storyRef.current) {
      storyRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [story]);

  useEffect(() => {
    if (sceneImages.length > 0 && imagesRef.current) {
      imagesRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [sceneImages]);

  const themeObj = THEMES.find((t) => t.id === selectedTheme);

  const imgClass =
    selectedTheme === "adventure" ? "scene-img img-adventure"
    : selectedTheme === "fantasy"   ? "scene-img img-fantasy"
    : selectedTheme === "comedy"    ? "scene-img img-comedy"
    : selectedTheme === "sci-fi"    ? "scene-img img-scifi"
    : selectedTheme === "horror"    ? "scene-img img-horror"
    : "scene-img";

  return (
    <main className="night-sky min-h-screen" style={{ fontFamily: "var(--font-lato), sans-serif" }}>
      {/* Stars */}
      {stars.map((s) => (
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
      {sparkles.map((sp) => (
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
              className="text-base italic font-semibold"
              style={{ color: "#b8860b", fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {new Date().toLocaleDateString("en-US", {
                weekday: "long", year: "numeric", month: "long", day: "numeric",
              })}
            </span>
          </div>

          <h2
            className="text-3xl font-bold mb-8"
            style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              color: "#b8860b",
              borderBottom: "2px solid rgba(184,134,11,0.4)",
              paddingBottom: "8px",
            }}
          >
            Dear Diary…
          </h2>

          {/* Child name */}
          <div className="mb-5">
            <label className="block text-sm font-bold uppercase tracking-widest mb-2" style={{ color: "#b8860b" }}>
              Child&apos;s Name *
            </label>
            <input
              type="text"
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder="e.g. Emma, Noah, Lily…"
              className="magic-input w-full px-4 py-2.5 text-base"
            />
          </div>

          {/* Child age */}
          <div className="mb-5">
            <label className="block text-sm font-bold uppercase tracking-widest mb-2" style={{ color: "#b8860b" }}>
              Child&apos;s Age
            </label>
            <input
              type="number"
              value={childAge}
              onChange={(e) => setChildAge(e.target.value)}
              placeholder="e.g. 5"
              min={1}
              max={18}
              className="magic-input w-32 px-4 py-2.5 text-base"
            />
          </div>

          {/* Theme selection */}
          <div className="mb-5">
            <label className="block text-sm font-bold uppercase tracking-widest mb-3" style={{ color: "#b8860b" }}>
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
            <label className="block text-sm font-bold uppercase tracking-widest mb-2" style={{ color: "#b8860b" }}>
              Child&apos;s Photo{" "}
              <span className="normal-case font-normal text-sm" style={{ color: "#b8860b" }}>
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
            <label className="block text-sm font-bold uppercase tracking-widest mb-2" style={{ color: "#b8860b" }}>
              What happened today? *
            </label>
            <textarea
              value={storyPrompt}
              onChange={(e) => setStoryPrompt(e.target.value)}
              placeholder={`Tell me about ${childName || "your child"}'s day… What did they do? Who did they meet? What made them laugh or feel brave? Every little detail makes the magic happen! ✨`}
              rows={6}
              className="magic-input w-full px-4 py-3 text-base resize-none"
              style={{ lineHeight: "1.7" }}
            />
            <div className="text-right mt-1 text-sm font-medium" style={{ color: "#b8860b" }}>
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
                {/* Avatar: shimmer → animated illustration → fallback photo */}
                {imagePreview && (
                  <div className="flex-shrink-0 relative" style={{ width: 72, height: 72 }}>
                    {avatarLoading ? (
                      <div
                        className="scene-skeleton rounded-full"
                        style={{ width: 72, height: 72 }}
                      />
                    ) : animatedAvatar ? (
                      <div
                        className={`rounded-full overflow-hidden avatar-ring ${
                          selectedTheme === "adventure" ? "avatar-adventure"
                          : selectedTheme === "fantasy"   ? "avatar-fantasy"
                          : selectedTheme === "comedy"    ? "avatar-comedy"
                          : selectedTheme === "sci-fi"    ? "avatar-scifi"
                          : selectedTheme === "horror"    ? "avatar-horror"
                          : ""
                        }`}
                        style={{ width: 72, height: 72 }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={animatedAvatar}
                          alt={`${childName} illustrated`}
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                      </div>
                    ) : (
                      <div
                        className="avatar-ring rounded-full overflow-hidden"
                        style={{ width: 72, height: 72 }}
                      >
                        <Image
                          src={imagePreview}
                          alt={childName}
                          width={72}
                          height={72}
                          className="object-cover w-full h-full"
                        />
                      </div>
                    )}
                    {animatedAvatar && (
                      <span
                        className="absolute -bottom-1 -right-1 text-xs px-1.5 py-0.5 rounded-full font-bold"
                        style={{ background: "linear-gradient(135deg,#c8a9fa,#a78bfa)", color: "white", fontSize: "0.6rem" }}
                      >
                        ✨ AI
                      </span>
                    )}
                  </div>
                )}
                <div>
                  <h3
                    className="text-2xl font-bold"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#1a0800" }}
                  >
                    {childName}&apos;s{" "}
                    <span style={{ color: themeObj?.selected || "#7c3aed" }}>
                      {themeObj?.label.split(" ").slice(1).join(" ")} Story
                    </span>
                  </h3>
                  <p className="text-sm mt-0.5 font-medium" style={{ color: "#b8860b" }}>
                    ✦ A magical tale crafted just for you ✦
                  </p>
                </div>
              </div>

              {/* Story text */}
              <div
                className="story-result px-5 py-5 text-base leading-loose"
                style={{ fontFamily: "Georgia, serif" }}
              >
                {story}
              </div>

              {/* Story footer */}
              <div
                className="mt-6 pt-4 flex items-center justify-between"
                style={{ borderTop: "1px solid rgba(150,120,80,0.2)" }}
              >
                <span className="text-sm italic font-semibold" style={{ color: "#b8860b" }}>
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

        {/* Scene images — shimmer skeleton while loading, grid when ready */}
        {(imagesLoading || sceneImages.length > 0) && (
          <div ref={imagesRef} className="w-full max-w-2xl mt-8">
            {/* Section header */}
            <div className="text-center mb-5">
              <h2
                className="text-2xl font-bold"
                style={{
                  fontFamily: "var(--font-playfair), Georgia, serif",
                  background: "linear-gradient(135deg, #e2c97e 0%, #c8a9fa 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                ✨ Magical Moments ✨
              </h2>
              <p className="text-purple-300 text-sm mt-1">
                {imagesLoading
                  ? "Painting your story into life…"
                  : "Key scenes from your story, brought to life"}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {imagesLoading
                ? Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="scene-skeleton rounded-xl overflow-hidden" style={{ aspectRatio: "1 / 1" }} />
                  ))
                : sceneImages.map((img, i) => (
                    <div key={i} className="scene-card" style={{ animationDelay: `${i * 0.15}s` }}>
                      <div className="scene-img-wrapper rounded-xl overflow-hidden" style={{ aspectRatio: "1 / 1" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.url}
                          alt={img.caption}
                          className={imgClass}
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                      </div>
                      <p
                        className="scene-caption text-xs mt-2 text-center italic px-1"
                        style={{ color: "rgba(220,200,255,0.75)" }}
                      >
                        {img.caption}
                      </p>
                    </div>
                  ))}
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
