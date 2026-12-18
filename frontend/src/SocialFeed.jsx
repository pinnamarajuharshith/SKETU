import { useEffect, useMemo, useState } from "react";
import { posts as seedPosts } from "./data.js";
import {
  REACTION_TYPES,
  SUPPORTED_INDIAN_LANGUAGES,
  TRADE_HASHTAGS,
  createFeedPost,
  createPostComment,
  deleteFeedPost,
  extractHashtags,
  extractMentions,
  fetchFeedPosts,
  fetchPostComments,
  normalizeSeedPost,
  paginateItems,
  reactToPost,
  repostFeedPost,
  updateFeedPost,
  validateCommentInput,
  validatePostInput,
} from "./social.js";
import { Avatar, Ic, toast } from "./ui.jsx";

function renderFormattedText(text, onSelectHashtag) {
  if (!text) return null;
  const parts = text.split(/(#[A-Za-z][A-Za-z0-9_]{1,39}|@[A-Za-z0-9_.-]{2,40})/g);
  return parts.map((part, idx) => {
    if (part.startsWith("#") && part.length > 2) {
      return (
        <button
          key={idx}
          type="button"
          className="htag-inline"
          onClick={() => onSelectHashtag?.(part)}
        >
          {part}
        </button>
      );
    }
    if (part.startsWith("@") && part.length > 2) {
      return (
        <span key={idx} className="mention-inline">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function MediaCard({ p }) {
  if (p.media_type === "image" && p.media_url) {
    return (
      <div className="pmedia-wrap">
        <img className="pmedia-img" src={p.media_url} alt={p.media_caption || "Post media"} />
        {p.media_caption && <p className="muted xs pmedia-cap">{p.media_caption}</p>}
      </div>
    );
  }
  if (p.media_type === "video" && p.media_url) {
    return (
      <div className="pmedia-wrap">
        <video className="pmedia-img" src={p.media_url} controls preload="metadata" />
        {p.media_caption && <p className="muted xs pmedia-cap">{p.media_caption}</p>}
      </div>
    );
  }
  const warm = p.seedNum !== 1 && p.id !== 1;
  const [c1, c2, c3] = warm ? ["#2c243b", "#8a4b63", "#d4956a"] : ["#1c2d38", "#3d6b75", "#c89566"];
  const bars = [38, 62, 48, 80, 66, 104, 92];
  return (
    <div className="media">
      <svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={`g${p.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c1} />
            <stop offset=".6" stopColor={c2} />
            <stop offset="1" stopColor={c3} />
          </linearGradient>
        </defs>
        <rect width="600" height="260" fill={`url(#g${p.id})`} />
        <rect x="110" y="34" width="380" height="190" rx="14" fill="#fff" opacity=".95" />
        <rect x="110" y="34" width="380" height="30" rx="14" fill="#f2f0ea" />
        <circle cx="128" cy="49" r="4" fill="#d97b6c" />
        <circle cx="142" cy="49" r="4" fill="#e0b56a" />
        <circle cx="156" cy="49" r="4" fill="#6aa885" />
        {bars.map((h, i) => (
          <rect key={i} x={132 + i * 28} y={206 - h} width="18" height={h} rx="4" fill={i === 5 ? c2 : "#dcd9d0"} />
        ))}
        <rect x="350" y="82" width="118" height="10" rx="5" fill="#dcd9d0" />
        <rect x="350" y="102" width="86" height="8" rx="4" fill="#eae7df" />
        <rect x="350" y="132" width="118" height="54" rx="10" fill={c1} />
        <text x="364" y="156" fontSize="12" fill="#fff" fontWeight="600">Activation</text>
        <text x="364" y="177" fontSize="20" fill="#fff" fontWeight="700">+22%</text>
      </svg>
      <span>{p.media_caption}</span>
    </div>
  );
}

function FeedPostCard({
  p,
  user,
  onReact,
  onUpdate,
  onDelete,
  onQuoteRepost,
  onSimpleRepost,
  onSelectHashtag,
}) {
  const [following, setFollowing] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(p.text);
  const [showComments, setShowComments] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [quoting, setQuoting] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState("");

  if (hidden) return null;

  const isOwner = p.can_edit || p.author_name === user.name;
  const loadedCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);
  const totalComments = commentsLoaded ? loadedCount : (p.comments_count || 0) + loadedCount;

  const loadComments = async () => {
    const next = !showComments;
    setShowComments(next);
    if (next && typeof p.id === "number" && p.author_id) {
      const res = await fetchPostComments(p.id);
      if (res.ok && res.data?.comments) {
        setComments(res.data.comments);
        setCommentsLoaded(true);
      }
    }
  };

  const addComment = async (parentId = null) => {
    const raw = parentId ? replyDraft : draft;
    const check = validateCommentInput({ text: raw, parentId });
    if (!check.ok) {
      toast(check.error);
      return;
    }

    if (typeof p.id === "number" && p.author_id) {
      const res = await createPostComment(p.id, check.payload);
      if (res.ok && res.data?.comment) {
        if (parentId) {
          setComments((prev) =>
            prev.map((c) =>
              c.id === parentId
                ? { ...c, replies: [...(c.replies || []), res.data.comment] }
                : c
            )
          );
          setReplyTo(null);
          setReplyDraft("");
        } else {
          setComments((prev) => [...prev, res.data.comment]);
          setDraft("");
        }
        return;
      }
    }

    const localComment = {
      id: Date.now(),
      parent_id: parentId,
      author_name: user.name,
      text: check.payload.text,
      mentions: extractMentions(check.payload.text),
      replies: [],
    };
    if (parentId) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === parentId ? { ...c, replies: [...(c.replies || []), localComment] } : c
        )
      );
      setReplyTo(null);
      setReplyDraft("");
    } else {
      setComments((prev) => [...prev, localComment]);
      setDraft("");
    }
  };

  const saveEdit = () => {
    if (!editDraft.trim()) return;
    onUpdate(p, editDraft.trim());
    setEditing(false);
  };

  const submitQuote = () => {
    if (!quoteDraft.trim()) return;
    onQuoteRepost(p, quoteDraft.trim());
    setQuoteDraft("");
    setQuoting(false);
  };

  return (
    <article className="card post">
      <div className="row top">
        <Avatar name={p.author_name} size={44} />
        <div className="grow">
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            <b>{p.author_name}</b>
            {p.has_verification_badge && (
              <span className="badge-ver" title="KYC Verified">
                ✓ Verified
              </span>
            )}
          </div>
          <p className="muted xs">{p.author_title}</p>
          <p className="muted xs">
            {p.timeLabel || "now"} · {p.language?.toUpperCase() || "HI"} · <Ic n="globe" s={11} />
          </p>
        </div>
        {isOwner ? (
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="follow"
              onClick={() => {
                setEditDraft(p.text);
                setEditing(!editing);
              }}
            >
              {editing ? "Cancel" : "Edit"}
            </button>
            <button type="button" className="follow" onClick={() => onDelete(p)}>
              Delete
            </button>
          </div>
        ) : (
          <button type="button" className="follow" onClick={() => setFollowing(!following)}>
            {following ? "Following" : "+ Follow"}
          </button>
        )}
        <button type="button" className="ibtn" aria-label="Hide post" onClick={() => setHidden(true)}>
          <Ic n="x" s={18} />
        </button>
      </div>

      {editing ? (
        <div className="gap">
          <textarea
            className="ta"
            rows={3}
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
          />
          <div className="row gap" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={saveEdit}>
              Save changes
            </button>
          </div>
        </div>
      ) : (
        <p className="ptext">{renderFormattedText(p.text, onSelectHashtag)}</p>
      )}

      {p.hashtags?.length > 0 && (
        <div className="chips" style={{ marginTop: 4 }}>
          {p.hashtags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="hchip"
              onClick={() => onSelectHashtag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {(p.media_gradient || p.media_url) && <MediaCard p={p} />}

      {p.quoted_post && (
        <div className="qcard">
          <div className="row" style={{ gap: 6 }}>
            <b className="sm">{p.quoted_post.author_name}</b>
            {p.quoted_post.has_verification_badge && (
              <span className="badge-ver">✓</span>
            )}
          </div>
          <p className="muted xs">{p.quoted_post.author_title}</p>
          <p className="sm" style={{ marginTop: 6 }}>
            {renderFormattedText(p.quoted_post.text, onSelectHashtag)}
          </p>
        </div>
      )}

      <div className="rpicker">
        {REACTION_TYPES.map((rt) => {
          const count = p.reactions?.[rt.id] || 0;
          const active = p.user_reaction === rt.id;
          return (
            <button
              key={rt.id}
              type="button"
              className={active ? "r on" : "r"}
              onClick={() => onReact(p, rt.id)}
            >
              {rt.label} {count > 0 ? `(${count})` : ""}
            </button>
          );
        })}
      </div>

      <div className="react">
        <button type="button" className={showComments ? "r on" : "r"} onClick={loadComments}>
          <Ic n="comment" s={17} /> {totalComments}
        </button>
        <button
          type="button"
          className={p.user_reposted ? "r on" : "r"}
          onClick={() => onSimpleRepost(p)}
        >
          <Ic n="repost" s={17} /> {p.reposts_count || 0}
        </button>
        <button type="button" className="r" onClick={() => setQuoting(!quoting)}>
          Quote
        </button>
        <button type="button" className="r" onClick={() => toast("Link copied")}>
          <Ic n="send" s={17} />
        </button>
      </div>

      {quoting && (
        <div className="cbox">
          <div className="cform">
            <input
              value={quoteDraft}
              onChange={(e) => setQuoteDraft(e.target.value)}
              placeholder="Add commentary with #CNC or @mention..."
            />
            <button type="button" className="btn" disabled={!quoteDraft.trim()} onClick={submitQuote}>
              Quote repost
            </button>
          </div>
        </div>
      )}

      {showComments && (
        <div className="cbox">
          {comments.map((c) => (
            <div className="citem" key={c.id}>
              <div className="between">
                <span>
                  <b>{c.author_name}</b> <span className="muted">· comment</span>
                </span>
                <button
                  type="button"
                  className="lnk"
                  style={{ fontSize: 12 }}
                  onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}
                >
                  Reply
                </button>
              </div>
              <p>{renderFormattedText(c.text, onSelectHashtag)}</p>
              {c.replies?.map((rep) => (
                <div className="creply" key={rep.id}>
                  <b>{rep.author_name}</b> <span className="muted">· reply</span>
                  <p>{renderFormattedText(rep.text, onSelectHashtag)}</p>
                </div>
              ))}
              {replyTo === c.id && (
                <div className="cform" style={{ marginTop: 8 }}>
                  <input
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addComment(c.id)}
                    placeholder={`Reply to ${c.author_name}...`}
                  />
                  <button
                    type="button"
                    className="btn"
                    disabled={!replyDraft.trim()}
                    onClick={() => addComment(c.id)}
                  >
                    Send
                  </button>
                </div>
              )}
            </div>
          ))}
          <div className="cform">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addComment(null)}
              placeholder="Add a comment or @mention..."
            />
            <button type="button" className="btn" disabled={!draft.trim()} onClick={() => addComment(null)}>
              Reply
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export function SocialFeed({ user, globalQ }) {
  const [list, setList] = useState(() => seedPosts.map(normalizeSeedPost));
  const [text, setText] = useState("");
  const [mediaType, setMediaType] = useState("none");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaCaption, setMediaCaption] = useState("");
  const [language, setLanguage] = useState("hi");
  const [tab, setTab] = useState("For you");
  const [sortBy, setSortBy] = useState("Top");
  const [activeHashtag, setActiveHashtag] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetchFeedPosts({ page: 1, pageSize: 20 }).then((res) => {
      if (!cancelled && res.ok && Array.isArray(res.data?.posts) && res.data.posts.length > 0) {
        setList(res.data.posts);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const publish = async () => {
    const check = validatePostInput({
      text,
      mediaType,
      mediaUrl,
      mediaCaption,
      language,
    });
    if (!check.ok) {
      toast(check.error);
      return;
    }

    const res = await createFeedPost(check.payload);
    if (res.ok && res.data?.post) {
      setList((prev) => [res.data.post, ...prev]);
    } else {
      const localPost = {
        id: Date.now(),
        author_id: null,
        author_name: user.name,
        author_title: user.title,
        has_verification_badge: true,
        text: check.payload.text,
        media_type: check.payload.media_type,
        media_url: check.payload.media_url,
        media_caption: check.payload.media_caption,
        language: check.payload.language,
        hashtags: extractHashtags(check.payload.text),
        mentions: extractMentions(check.payload.text),
        reactions: { like: 0, celebrate: 0, support: 0, insightful: 0 },
        total_reactions: 0,
        user_reaction: null,
        comments_count: 0,
        reposts_count: 0,
        user_reposted: false,
        quoted_post: null,
        can_edit: true,
        timeLabel: "now",
      };
      setList((prev) => [localPost, ...prev]);
    }
    setText("");
    setMediaType("none");
    setMediaUrl("");
    setMediaCaption("");
    setSortBy("Recent");
    setPage(1);
    toast("Post published");
  };

  const handleReact = async (post, reactionType) => {
    if (typeof post.id === "number" && post.author_id) {
      const res = await reactToPost(post.id, reactionType);
      if (res.ok && res.data) {
        setList((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  reactions: res.data.reactions,
                  total_reactions: res.data.total_reactions,
                  user_reaction: res.data.user_reaction,
                }
              : item
          )
        );
        return;
      }
    }

    setList((prev) =>
      prev.map((item) => {
        if (item.id !== post.id) return item;
        const nextReactions = { ...(item.reactions || {}) };
        const old = item.user_reaction;
        if (old) nextReactions[old] = Math.max(0, (nextReactions[old] || 0) - 1);
        const nextUserReaction = old === reactionType ? null : reactionType;
        if (nextUserReaction) {
          nextReactions[nextUserReaction] = (nextReactions[nextUserReaction] || 0) + 1;
        }
        const total = Object.values(nextReactions).reduce((a, b) => a + b, 0);
        return {
          ...item,
          reactions: nextReactions,
          total_reactions: total,
          user_reaction: nextUserReaction,
        };
      })
    );
  };

  const handleUpdate = async (post, newText) => {
    if (typeof post.id === "number" && post.author_id) {
      const res = await updateFeedPost(post.id, { text: newText });
      if (res.ok && res.data?.post) {
        setList((prev) => prev.map((item) => (item.id === post.id ? res.data.post : item)));
        toast("Post updated");
        return;
      }
    }
    setList((prev) =>
      prev.map((item) =>
        item.id === post.id
          ? {
              ...item,
              text: newText,
              hashtags: extractHashtags(newText),
              mentions: extractMentions(newText),
            }
          : item
      )
    );
    toast("Post updated");
  };

  const handleDelete = async (post) => {
    if (typeof post.id === "number" && post.author_id) {
      const res = await deleteFeedPost(post.id);
      if (!res.ok && !res.unreachable) {
        toast(res.error || "Cannot delete post");
        return;
      }
    }
    setList((prev) => prev.filter((item) => item.id !== post.id));
    toast("Post deleted");
  };

  const handleSimpleRepost = async (post) => {
    if (typeof post.id === "number" && post.author_id) {
      const res = await repostFeedPost(post.id, {});
      if (res.ok && res.data) {
        setList((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  user_reposted: res.data.user_reposted,
                  reposts_count: res.data.reposts_count,
                }
              : item
          )
        );
        toast(res.data.user_reposted ? "Reposted to your network" : "Repost removed");
        return;
      }
    }
    setList((prev) =>
      prev.map((item) =>
        item.id === post.id
          ? {
              ...item,
              user_reposted: !item.user_reposted,
              reposts_count: Math.max(0, (item.reposts_count || 0) + (item.user_reposted ? -1 : 1)),
            }
          : item
      )
    );
    toast(post.user_reposted ? "Repost removed" : "Reposted to your network");
  };

  const handleQuoteRepost = async (post, quoteText) => {
    if (typeof post.id === "number" && post.author_id) {
      const res = await repostFeedPost(post.id, { text: quoteText, language });
      if (res.ok && res.data?.post) {
        setList((prev) => [res.data.post, ...prev]);
        toast("Quote repost published");
        return;
      }
    }
    setList((prev) => [
      {
        id: Date.now(),
        author_id: null,
        author_name: user.name,
        author_title: user.title,
        has_verification_badge: true,
        text: quoteText,
        media_type: "none",
        media_url: "",
        media_caption: "",
        language,
        hashtags: extractHashtags(quoteText),
        mentions: extractMentions(quoteText),
        reactions: { like: 0, celebrate: 0, support: 0, insightful: 0 },
        total_reactions: 0,
        user_reaction: null,
        comments_count: 0,
        reposts_count: 0,
        user_reposted: false,
        quoted_post: post,
        can_edit: true,
        timeLabel: "now",
      },
      ...prev,
    ]);
    setSortBy("Recent");
    setPage(1);
    toast("Quote repost published");
  };

  const filtered = useMemo(() => {
    let out = list.filter((p) => {
      if (tab === "Network" && p.timeLabel === "Promoted") return false;
      if (activeHashtag) {
        const target = activeHashtag.toLowerCase();
        if (!(p.hashtags || []).some((h) => h.toLowerCase() === target)) return false;
      }
      if (globalQ.trim()) {
        const q = globalQ.toLowerCase();
        return (
          (p.author_name || "") +
          (p.text || "") +
          (p.author_title || "") +
          (p.hashtags || []).join(" ")
        )
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
    if (sortBy === "Top") {
      out = [...out].sort((a, b) => (b.total_reactions || 0) - (a.total_reactions || 0));
    }
    return out;
  }, [list, tab, sortBy, globalQ, activeHashtag]);

  const paged = useMemo(() => paginateItems(filtered, 1, page * 5), [filtered, page]);

  return (
    <div>
      <section className="card ptabs">
        {["For you", "Network"].map((t) => (
          <button key={t} type="button" className={tab === t ? "pt on" : "pt"} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </section>

      <section className="card composer">
        <div className="row">
          <Avatar name={user.name} size={42} />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share a trade update with #CNC, #Welding or @mention..."
            onKeyDown={(e) => e.key === "Enter" && publish()}
          />
          {(text.trim() || mediaUrl.trim()) && (
            <button type="button" className="btn" onClick={publish}>
              Post
            </button>
          )}
        </div>

        {mediaType !== "none" && (
          <div className="gap" style={{ display: "grid", gap: 8 }}>
            <input
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder={`Paste https:// ${mediaType} URL`}
            />
            <input
              value={mediaCaption}
              onChange={(e) => setMediaCaption(e.target.value)}
              placeholder="Optional caption"
            />
          </div>
        )}

        <div className="cbtns">
          <button type="button" onClick={() => setMediaType(mediaType === "video" ? "none" : "video")}>
            <Ic n="play" s={16} /> Video
          </button>
          <button type="button" onClick={() => setMediaType(mediaType === "image" ? "none" : "image")}>
            <Ic n="image" s={16} /> Photo
          </button>
          <select
            aria-label="Post language"
            className="sortsel"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {SUPPORTED_INDIAN_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.code})
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="chips" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className={!activeHashtag ? "hchip on" : "hchip"}
          onClick={() => {
            setActiveHashtag("");
            setPage(1);
          }}
        >
          All trades
        </button>
        {TRADE_HASHTAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            className={activeHashtag.toLowerCase() === tag.toLowerCase() ? "hchip on" : "hchip"}
            onClick={() => {
              setActiveHashtag(activeHashtag === tag ? "" : tag);
              setPage(1);
            }}
          >
            {tag}
          </button>
        ))}
      </div>

      <p className="sort muted xs">
        <span>
          Sort by:{" "}
          <button
            type="button"
            className="sort-btn"
            onClick={() => setSortBy(sortBy === "Top" ? "Recent" : "Top")}
          >
            {sortBy}
          </button>
        </span>
      </p>

      {paged.items.length === 0 && (
        <section className="card empty">
          No posts match {activeHashtag || (globalQ ? `“${globalQ}”` : "your filter")}.
        </section>
      )}

      {paged.items.map((p) => (
        <FeedPostCard
          key={p.id}
          p={p}
          user={user}
          onReact={handleReact}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onSimpleRepost={handleSimpleRepost}
          onQuoteRepost={handleQuoteRepost}
          onSelectHashtag={(tag) => {
            setActiveHashtag(tag);
            setPage(1);
          }}
        />
      ))}

      {paged.hasNext && (
        <button type="button" className="btn-o full" onClick={() => setPage((n) => n + 1)}>
          Load more posts
        </button>
      )}
    </div>
  );
}
