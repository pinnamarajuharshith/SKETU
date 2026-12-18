export const SUPPORTED_INDIAN_LANGUAGES = [
  { code: "as", name: "Assamese" },
  { code: "bn", name: "Bengali" },
  { code: "brx", name: "Bodo" },
  { code: "doi", name: "Dogri" },
  { code: "gu", name: "Gujarati" },
  { code: "hi", name: "Hindi" },
  { code: "kn", name: "Kannada" },
  { code: "ks", name: "Kashmiri" },
  { code: "kok", name: "Konkani" },
  { code: "mai", name: "Maithili" },
  { code: "ml", name: "Malayalam" },
  { code: "mni", name: "Manipuri" },
  { code: "mr", name: "Marathi" },
  { code: "ne", name: "Nepali" },
  { code: "or", name: "Odia" },
  { code: "pa", name: "Punjabi" },
  { code: "sa", name: "Sanskrit" },
  { code: "sat", name: "Santali" },
  { code: "sd", name: "Sindhi" },
  { code: "ta", name: "Tamil" },
  { code: "te", name: "Telugu" },
  { code: "ur", name: "Urdu" },
];

const LANGUAGE_CODES = new Set(SUPPORTED_INDIAN_LANGUAGES.map((l) => l.code));

export const REACTION_TYPES = [
  { id: "like", label: "Like" },
  { id: "celebrate", label: "Celebrate" },
  { id: "support", label: "Support" },
  { id: "insightful", label: "Insightful" },
];

const REACTION_SET = new Set(REACTION_TYPES.map((r) => r.id));

export const TRADE_HASHTAGS = [
  "#CNC",
  "#Welding",
  "#Electrical",
  "#Safety",
  "#HVAC",
  "#CraneOps",
];

const HASHTAG_RE = /(?:^|[^A-Za-z0-9_])#([A-Za-z][A-Za-z0-9_]{1,39})/g;
const MENTION_RE = /(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})/g;

export function isSupportedIndianLanguage(code) {
  return typeof code === "string" && LANGUAGE_CODES.has(code);
}

export function isValidReactionType(type) {
  return typeof type === "string" && REACTION_SET.has(type);
}

export function isSafeMediaUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null || rawUrl === "") return true;
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function extractHashtags(text) {
  if (typeof text !== "string" || !text) return [];
  const seen = new Set();
  const tags = [];
  for (const match of text.matchAll(HASHTAG_RE)) {
    const tag = `#${match[1]}`;
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }
  return tags;
}

export function extractMentions(text) {
  if (typeof text !== "string" || !text) return [];
  const seen = new Set();
  const mentions = [];
  for (const match of text.matchAll(MENTION_RE)) {
    const mention = `@${match[1]}`;
    const key = mention.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      mentions.push(mention);
    }
  }
  return mentions;
}

export function validatePostInput({
  text = "",
  mediaType = "none",
  mediaUrl = "",
  mediaCaption = "",
  language = "hi",
  quotedPostId = null,
}) {
  if (typeof text !== "string") {
    return { ok: false, error: "Post text must be a string." };
  }
  if (!["none", "image", "video"].includes(mediaType)) {
    return { ok: false, error: "Media type must be none, image, or video." };
  }
  const cleanUrl = typeof mediaUrl === "string" ? mediaUrl.trim() : "";
  if (mediaType !== "none" && !cleanUrl) {
    return { ok: false, error: "Provide an http(s) URL for photo or video media." };
  }
  if (!isSafeMediaUrl(cleanUrl)) {
    return { ok: false, error: "Media URL must start with http:// or https://." };
  }
  if (!isSupportedIndianLanguage(language)) {
    return { ok: false, error: "Select a supported Indian language." };
  }
  const cleanText = text.trim();
  if (!cleanText && !cleanUrl && !quotedPostId) {
    return { ok: false, error: "Write a message, attach media, or quote a post." };
  }
  if (cleanText.length > 2000) {
    return { ok: false, error: "Post text cannot exceed 2000 characters." };
  }
  return {
    ok: true,
    payload: {
      text: cleanText,
      media_type: mediaType,
      media_url: cleanUrl,
      media_caption: typeof mediaCaption === "string" ? mediaCaption.trim().slice(0, 200) : "",
      language,
      ...(quotedPostId ? { quoted_post_id: quotedPostId } : {}),
    },
  };
}

export function validateCommentInput({ text = "", parentId = null }) {
  if (typeof text !== "string" || !text.trim()) {
    return { ok: false, error: "Comment cannot be empty." };
  }
  if (text.trim().length > 1000) {
    return { ok: false, error: "Comment cannot exceed 1000 characters." };
  }
  return {
    ok: true,
    payload: {
      text: text.trim(),
      ...(parentId ? { parent_id: parentId } : {}),
    },
  };
}

export function paginateItems(items, page = 1, pageSize = 5) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.max(1, Math.min(50, Number(pageSize) || 5));
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalCount,
    totalPages,
    hasNext: safePage < totalPages,
    hasPrevious: safePage > 1,
  };
}

export function normalizeSeedPost(seed) {
  const hashtags = extractHashtags(seed.text || "");
  return {
    id: `seed-${seed.id}`,
    seedNum: seed.id,
    author_id: null,
    author_name: seed.name,
    author_title: seed.title,
    has_verification_badge: seed.time === "Promoted" || seed.id === 1,
    text: seed.text,
    media_type: seed.media ? "image" : "none",
    media_url: "",
    media_gradient: seed.media || "",
    media_caption: seed.caption || "",
    language: "hi",
    hashtags: hashtags.length ? hashtags : ["#CNC", "#Welding"],
    mentions: extractMentions(seed.text || ""),
    reactions: {
      like: seed.likes || 0,
      celebrate: 0,
      support: 0,
      insightful: 0,
    },
    total_reactions: seed.likes || 0,
    user_reaction: null,
    comments_count: seed.comments || 0,
    reposts_count: seed.reposts || 0,
    user_reposted: false,
    quoted_post: null,
    can_edit: false,
    timeLabel: seed.time,
  };
}

function readCookie(name) {
  if (typeof document === "undefined" || !document.cookie) return "";
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return "";
}

function readAuthToken() {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem("sketu_token") : "";
  } catch {
    return "";
  }
}

async function socialRequest(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const token = readAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCookie("csrftoken");
    if (csrf) headers["X-CSRFToken"] = csrf;
  }
  try {
    const resp = await fetch(path, {
      method,
      headers,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const ct = resp.headers.get("content-type") || "";
    if (!ct.includes("application/json")) {
      return { ok: false, unreachable: true, status: resp.status };
    }
    const data = await resp.json();
    if (!resp.ok) {
      return { ok: false, unreachable: false, status: resp.status, error: data?.error };
    }
    return { ok: true, status: resp.status, data };
  } catch {
    return { ok: false, unreachable: true, status: 0 };
  }
}

export function fetchFeedPosts(params = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("page_size", String(params.pageSize));
  if (params.hashtag) qs.set("hashtag", params.hashtag);
  if (params.sort) qs.set("sort", params.sort);
  if (params.q) qs.set("q", params.q);
  const query = qs.toString();
  return socialRequest(`/api/social/posts/${query ? `?${query}` : ""}`);
}

export function createFeedPost(payload) {
  return socialRequest("/api/social/posts/", { method: "POST", body: payload });
}

export function updateFeedPost(postId, payload) {
  return socialRequest(`/api/social/posts/${postId}/`, { method: "PATCH", body: payload });
}

export function deleteFeedPost(postId) {
  return socialRequest(`/api/social/posts/${postId}/`, { method: "DELETE" });
}

export function reactToPost(postId, reactionType) {
  return socialRequest(`/api/social/posts/${postId}/react/`, {
    method: "POST",
    body: { reaction_type: reactionType },
  });
}

export function fetchPostComments(postId) {
  return socialRequest(`/api/social/posts/${postId}/comments/`);
}

export function createPostComment(postId, payload) {
  return socialRequest(`/api/social/posts/${postId}/comments/`, {
    method: "POST",
    body: payload,
  });
}

export function repostFeedPost(postId, payload = {}) {
  return socialRequest(`/api/social/posts/${postId}/repost/`, {
    method: "POST",
    body: payload,
  });
}
