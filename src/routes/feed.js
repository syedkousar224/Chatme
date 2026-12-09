const router = require('express').Router();
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware');
const User = require('../models/User');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Like = require('../models/Like');
const Bookmark = require('../models/Bookmark');
const Follow = require('../models/Follow');
const Report = require('../models/Report');
const { wrap } = require('../util');
const { notify } = require('../notify');
const { deletePostData } = require('../cleanup');
const { mask } = require('../wordfilter');

const PAGE = 20;
const COMMENT_PAGE = 30;
const REASONS = ['harassment', 'sexual', 'minor', 'hate', 'spam', 'other'];
const SELECT = 'username avatarColor avatarIcon bio official';

const limiter = (windowMs, limit, error) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error } });
const postLimiter = limiter(10 * 60 * 1000, 10, 'You are posting too fast. Please wait a few minutes.');
const commentLimiter = limiter(10 * 60 * 1000, 40, 'You are commenting too fast. Please wait a few minutes.');
const actionLimiter = limiter(60 * 1000, 120, 'Slow down a little.');
const reportLimiter = limiter(60 * 60 * 1000, 10, 'You have sent too many reports. Please try again later.');

const card = (u) => ({
  id: String(u._id),
  username: u.username,
  avatarColor: u.avatarColor,
  avatarIcon: u.avatarIcon || '',
  bio: u.bio || '',
  official: !!u.official,
});
const validId = (id) => mongoose.isValidObjectId(id);
const isAdmin = (req) => !!(req.user && req.user.role === 'admin');
const snippet = (t, n = 80) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

// Turns post documents into what the pages need: author, my like/save/follow state.
// Posts whose author is banned or deleted are left out.
async function present(req, posts) {
  const meId = req.user ? req.user._id : null;
  const ids = posts.map((p) => p._id);
  const authorIds = [...new Set(posts.map((p) => String(p.author)))];
  const [authors, likes, saves, follows] = await Promise.all([
    User.find({ _id: { $in: authorIds }, banned: false }).select(SELECT).lean(),
    meId ? Like.find({ user: meId, post: { $in: ids } }).select('post').lean() : [],
    meId ? Bookmark.find({ user: meId, post: { $in: ids } }).select('post').lean() : [],
    meId ? Follow.find({ follower: meId, following: { $in: authorIds } }).select('following').lean() : [],
  ]);
  const A = new Map(authors.map((u) => [String(u._id), u]));
  const L = new Set(likes.map((x) => String(x.post)));
  const S = new Set(saves.map((x) => String(x.post)));
  const F = new Set(follows.map((x) => String(x.following)));
  return posts
    .filter((p) => A.has(String(p.author)))
    .map((p) => ({
      id: String(p._id),
      text: p.text,
      createdAt: p.createdAt,
      likeCount: Math.max(0, p.likeCount || 0),
      commentCount: Math.max(0, p.commentCount || 0),
      author: card(A.get(String(p.author))),
      liked: L.has(String(p._id)),
      saved: S.has(String(p._id)),
      following: F.has(String(p.author)),
      mine: !!meId && String(p.author) === String(meId),
    }));
}

// ---- timeline ----
router.get(
  '/',
  wrap(async (req, res) => {
    const tab = ['all', 'following', 'saved'].includes(req.query.tab) ? req.query.tab : 'all';
    const filter = {};
    const before = req.query.before ? new Date(req.query.before) : null;
    if (before && !isNaN(before)) filter.createdAt = { $lt: before };

    if (req.query.user) {
      const key = String(req.query.user);
      const q = /^[a-f0-9]{24}$/i.test(key) ? { _id: key } : { username: key.toLowerCase() };
      const u = await User.findOne({ ...q, banned: false }).select('_id').lean();
      if (!u) return res.json({ posts: [], next: null });
      filter.author = u._id;
    } else if (tab === 'following') {
      if (!req.user) return res.status(401).json({ error: 'Log in to see posts from people you follow.' });
      const f = await Follow.find({ follower: req.user._id }).select('following').lean();
      filter.author = { $in: f.map((x) => x.following) };
    } else if (tab === 'saved') {
      if (!req.user) return res.status(401).json({ error: 'Log in to see your saved posts.' });
      const b = await Bookmark.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(300).select('post').lean();
      filter._id = { $in: b.map((x) => x.post) };
    }

    const rows = await Post.find(filter).sort({ createdAt: -1 }).limit(PAGE + 1).lean();
    const more = rows.length > PAGE;
    const page = rows.slice(0, PAGE);
    const posts = await present(req, page);
    res.json({ posts, next: more ? page[page.length - 1].createdAt.toISOString() : null });
  })
);

// Today's Question of the day (a post from the official account)
router.get(
  '/prompt',
  wrap(async (req, res) => {
    const p = await Post.findOne({ kind: 'prompt' }).sort({ createdAt: -1 }).lean();
    if (!p) return res.json({ post: null });
    const [post] = await present(req, [p]);
    res.json({ post: post || null });
  })
);

// People you might want to follow
router.get(
  '/suggestions',
  wrap(async (req, res) => {
    const meId = req.user ? String(req.user._id) : null;
    let skip = new Set(meId ? [meId] : []);
    if (meId) {
      const f = await Follow.find({ follower: req.user._id }).select('following').lean();
      f.forEach((x) => skip.add(String(x.following)));
    }
    const recent = await Post.find().sort({ createdAt: -1 }).limit(200).select('author').lean();
    const ids = [...new Set(recent.map((p) => String(p.author)))].filter((id) => !skip.has(id)).slice(0, 20);

    const base = { banned: false, 'settings.searchable': { $ne: false } };
    let users = await User.find({ ...base, _id: { $in: ids } }).select(SELECT).limit(5).lean();
    if (users.length < 5) {
      const have = new Set([...skip, ...users.map((u) => String(u._id))]);
      const extra = await User.find({ ...base, _id: { $nin: [...have] } })
        .sort({ createdAt: -1 })
        .limit(5 - users.length)
        .select(SELECT)
        .lean();
      users = users.concat(extra);
    }
    res.json({ users: users.map(card) });
  })
);

router.get(
  '/stats/me',
  requireAuth,
  wrap(async (req, res) => {
    const me = req.user._id;
    const [posts, followers, following] = await Promise.all([
      Post.countDocuments({ author: me }),
      Follow.countDocuments({ following: me }),
      Follow.countDocuments({ follower: me }),
    ]);
    res.json({ posts, followers, following });
  })
);

// ---- create ----
router.post(
  '/',
  requireAuth,
  postLimiter,
  wrap(async (req, res) => {
    const raw = String((req.body || {}).text || '').replace(/\r\n/g, '\n').trim();
    const text = mask(raw.replace(/\n{3,}/g, '\n\n'));
    if (!text) return res.status(400).json({ error: 'Write something first.' });
    if (text.length > 300) return res.status(400).json({ error: 'Posts can be up to 300 characters.' });

    const last = await Post.findOne({ author: req.user._id }).sort({ createdAt: -1 }).select('createdAt').lean();
    if (last && Date.now() - last.createdAt.getTime() < 5000) {
      return res.status(429).json({ error: 'Please wait a few seconds between posts.' });
    }
    const post = await Post.create({ author: req.user._id, text });
    const [p] = await present(req, [post.toObject()]);
    res.status(201).json({ post: p });
  })
);

// ---- follow ----
router.post(
  '/users/:userId/follow',
  requireAuth,
  actionLimiter,
  wrap(async (req, res) => {
    const id = req.params.userId;
    if (!validId(id)) return res.status(400).json({ error: 'Bad id.' });
    if (String(id) === String(req.user._id)) return res.status(400).json({ error: 'You cannot follow yourself.' });
    const target = await User.findOne({ _id: id, banned: false }).select('_id').lean();
    if (!target) return res.status(404).json({ error: 'User not found.' });

    const want = (req.body || {}).follow !== false;
    const key = { follower: req.user._id, following: target._id };
    if (want) {
      try {
        const r = await Follow.updateOne(key, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
        if (r.upsertedCount) notify(req.app.get('io'), { user: target._id, actor: req.user._id, type: 'follow' });
      } catch (e) {
        if (e.code !== 11000) throw e;
      }
    } else {
      await Follow.deleteOne(key);
    }
    const followers = await Follow.countDocuments({ following: target._id });
    res.json({ following: want, followers });
  })
);

// ---- comments (delete) ----
router.delete(
  '/comments/:cid',
  requireAuth,
  wrap(async (req, res) => {
    if (!validId(req.params.cid)) return res.status(400).json({ error: 'Bad id.' });
    const c = await Comment.findById(req.params.cid);
    if (!c) return res.status(404).json({ error: 'Comment not found.' });
    const post = await Post.findById(c.post).select('author').lean();
    const me = String(req.user._id);
    const allowed = String(c.author) === me || (post && String(post.author) === me) || isAdmin(req);
    if (!allowed) return res.status(403).json({ error: 'You cannot delete this comment.' });
    await c.deleteOne();
    const upd = await Post.findByIdAndUpdate(c.post, { $inc: { commentCount: -1 } }, { new: true }).select('commentCount').lean();
    res.json({ ok: true, commentCount: upd ? Math.max(0, upd.commentCount) : 0 });
  })
);

// ---- one post ----
router.get(
  '/:id',
  wrap(async (req, res) => {
    if (!validId(req.params.id)) return res.status(404).json({ error: 'Post not found.' });
    const post = await Post.findById(req.params.id).lean();
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    const [p] = await present(req, [post]);
    if (!p) return res.status(404).json({ error: 'Post not found.' });
    res.json({ post: p });
  })
);

router.delete(
  '/:id',
  requireAuth,
  wrap(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const post = await Post.findById(req.params.id).select('author').lean();
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (String(post.author) !== String(req.user._id) && !isAdmin(req)) {
      return res.status(403).json({ error: 'You cannot delete this post.' });
    }
    await deletePostData(post._id);
    res.json({ ok: true });
  })
);

// ---- like / save ----
router.post(
  '/:id/like',
  requireAuth,
  actionLimiter,
  wrap(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const post = await Post.findById(req.params.id).select('author text').lean();
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const want = (req.body || {}).like !== false;
    const key = { post: post._id, user: req.user._id };
    let changed = false;
    if (want) {
      try {
        const r = await Like.updateOne(key, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
        changed = !!r.upsertedCount;
      } catch (e) {
        if (e.code !== 11000) throw e;
      }
      if (changed) {
        notify(req.app.get('io'), { user: post.author, actor: req.user._id, type: 'like', post: post._id, text: snippet(post.text) });
      }
    } else {
      changed = (await Like.deleteOne(key)).deletedCount > 0;
    }
    if (changed) await Post.updateOne({ _id: post._id }, { $inc: { likeCount: want ? 1 : -1 } });
    const cur = await Post.findById(post._id).select('likeCount').lean();
    res.json({ liked: want, likeCount: Math.max(0, cur ? cur.likeCount : 0) });
  })
);

router.post(
  '/:id/save',
  requireAuth,
  actionLimiter,
  wrap(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const post = await Post.findById(req.params.id).select('_id').lean();
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    const want = (req.body || {}).save !== false;
    const key = { user: req.user._id, post: post._id };
    if (want) {
      try {
        await Bookmark.updateOne(key, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
      } catch (e) {
        if (e.code !== 11000) throw e;
      }
    } else {
      await Bookmark.deleteOne(key);
    }
    res.json({ saved: want });
  })
);

// ---- comments ----
router.get(
  '/:id/comments',
  wrap(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const filter = { post: req.params.id };
    const before = req.query.before ? new Date(req.query.before) : null;
    if (before && !isNaN(before)) filter.createdAt = { $lt: before };

    const rows = await Comment.find(filter).sort({ createdAt: -1 }).limit(COMMENT_PAGE + 1).lean();
    const hasOlder = rows.length > COMMENT_PAGE;
    const page = rows.slice(0, COMMENT_PAGE).reverse(); // oldest first for reading

    const authors = await User.find({ _id: { $in: [...new Set(page.map((c) => String(c.author)))] }, banned: false })
      .select(SELECT)
      .lean();
    const A = new Map(authors.map((u) => [String(u._id), u]));
    const post = await Post.findById(req.params.id).select('author').lean();
    const postAuthor = post ? String(post.author) : '';
    const me = req.user ? String(req.user._id) : null;

    res.json({
      comments: page
        .filter((c) => A.has(String(c.author)))
        .map((c) => ({
          id: String(c._id),
          text: c.text,
          createdAt: c.createdAt,
          author: card(A.get(String(c.author))),
          canDelete: !!me && (String(c.author) === me || postAuthor === me || isAdmin(req)),
        })),
      older: hasOlder && page.length ? page[0].createdAt.toISOString() : null,
    });
  })
);

router.post(
  '/:id/comments',
  requireAuth,
  commentLimiter,
  wrap(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const text = mask(String((req.body || {}).text || '').replace(/\s+/g, ' ').trim());
    if (!text) return res.status(400).json({ error: 'Write something first.' });
    if (text.length > 200) return res.status(400).json({ error: 'Comments can be up to 200 characters.' });
    const post = await Post.findById(req.params.id).select('author').lean();
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const c = await Comment.create({ post: post._id, author: req.user._id, text });
    const upd = await Post.findByIdAndUpdate(post._id, { $inc: { commentCount: 1 } }, { new: true }).select('commentCount').lean();
    notify(req.app.get('io'), { user: post.author, actor: req.user._id, type: 'comment', post: post._id, text: snippet(text) });
    res.status(201).json({
      comment: { id: String(c._id), text, createdAt: c.createdAt, author: card(req.user), canDelete: true },
      commentCount: upd ? upd.commentCount : 1,
    });
  })
);

// ---- report ----
router.post(
  '/:id/report',
  requireAuth,
  reportLimiter,
  wrap(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const post = await Post.findById(req.params.id).lean();
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (String(post.author) === String(req.user._id)) return res.status(400).json({ error: 'You cannot report your own post.' });
    const author = await User.findById(post.author).select('username').lean();
    const name = author ? author.username : 'unknown';
    const b = req.body || {};
    await Report.create({
      reporter: { userId: req.user._id, name: req.user.username },
      reported: { userId: post.author, name },
      reason: REASONS.includes(b.reason) ? b.reason : 'other',
      details: String(b.details || '').slice(0, 300),
      transcript: [{ from: name + ' (feed post)', text: post.text, at: post.createdAt }],
    });
    res.json({ ok: true });
  })
);

module.exports = router;
