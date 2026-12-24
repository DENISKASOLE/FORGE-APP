import { describe, expect, it } from "vitest";
import { youtubeVideoId, getVideoThumb, normalizeExerciseName, resolveExerciseThumb } from "./exerciseVideos.js";

const ID = "dQw4w9WgXcQ";

describe("youtubeVideoId", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?t=42s&v=${ID}&list=PL123`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc123`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
    `https://music.youtube.com/watch?v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `youtube.com/watch?v=${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
  ])("parses %s", (url) => {
    expect(youtubeVideoId(url)).toBe(ID);
  });

  it.each(["", null, undefined, "https://vimeo.com/123456", "not a url", "https://www.youtube.com/@channel"])(
    "rejects %s",
    (url) => {
      expect(youtubeVideoId(url)).toBeNull();
    },
  );
});

describe("getVideoThumb", () => {
  it("returns mq first (true 16:9, no letterbox bars) with hq fallback", () => {
    const t = getVideoThumb(`https://youtu.be/${ID}`);
    expect(t.thumb).toBe(`https://img.youtube.com/vi/${ID}/mqdefault.jpg`);
    expect(t.thumbs).toEqual([
      `https://img.youtube.com/vi/${ID}/mqdefault.jpg`,
      `https://img.youtube.com/vi/${ID}/hqdefault.jpg`,
    ]);
    expect(t.thumbsLarge).toEqual([
      `https://img.youtube.com/vi/${ID}/maxresdefault.jpg`,
      `https://img.youtube.com/vi/${ID}/mqdefault.jpg`,
      `https://img.youtube.com/vi/${ID}/hqdefault.jpg`,
    ]);
    expect(t.videoId).toBe(ID);
  });
});

describe("normalizeExerciseName", () => {
  it("forgives case, punctuation, spacing and plurals", () => {
    expect(normalizeExerciseName("Cable Lateral Raises")).toBe(normalizeExerciseName("cable  lateral-raise"));
    expect(normalizeExerciseName("Chest-Supported Row")).toBe(normalizeExerciseName("chest supported rows"));
    expect(normalizeExerciseName("DB Flyes")).toBe(normalizeExerciseName("db flye"));
  });
  it("does not mangle ss/us/is endings", () => {
    expect(normalizeExerciseName("Press")).toBe("press");
    expect(normalizeExerciseName("Status")).toBe("status");
  });
});

describe("resolveExerciseThumb priority", () => {
  const library = [
    { name: "Incline DB Press", videoUrl: "https://youtu.be/aaaaaaaaaaa" },
    { name: "Machine Chest Fly", videoUrl: "https://www.youtube.com/shorts/bbbbbbbbbbb" },
  ];

  it("library video wins over stored program video, updates reflect live", () => {
    const t = resolveExerciseThumb({
      exercise: { name: "Incline DB Press", videoUrl: `https://youtu.be/${ID}` },
      library,
    });
    expect(t.videoId).toBe("aaaaaaaaaaa");
  });

  it("substituted exercise library video wins over original", () => {
    const t = resolveExerciseThumb({
      exercise: { name: "Incline DB Press", videoUrl: `https://youtu.be/${ID}` },
      name: "Incline DB Press",
      substitutedName: "machine chest flys",
      library,
    });
    expect(t.videoId).toBe("bbbbbbbbbbb");
  });

  it("library matched by normalized name when exercise has no video", () => {
    const t = resolveExerciseThumb({
      exercise: { name: "incline db presses", videoUrl: "" },
      library,
    });
    expect(t.videoId).toBe("aaaaaaaaaaa");
  });

  it("meta videoUrl is the last fallback", () => {
    const t = resolveExerciseThumb({
      name: "Unknown Move",
      library,
      meta: { videoUrl: `https://music.youtube.com/watch?v=${ID}` },
    });
    expect(t.videoId).toBe(ID);
  });

  it("invalid URLs fall through to the next source", () => {
    const t = resolveExerciseThumb({
      exercise: { name: "Incline DB Press", videoUrl: "https://vimeo.com/123" },
      library,
    });
    expect(t.videoId).toBe("aaaaaaaaaaa");
  });

  it("null when no video anywhere", () => {
    expect(resolveExerciseThumb({ name: "Totally Made Up Move", library })).toBeNull();
    // Catalogue fallback: Plank now resolves its built-in demo.
    expect(resolveExerciseThumb({ name: "Plank", library })).not.toBeNull();
    expect(resolveExerciseThumb({})).toBeNull();
  });
});
