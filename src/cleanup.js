const Post = require('./models/Post');
const Comment = require('./models/Comment');
const Like = require('./models/Like');
const Bookmark = require('./models/Bookmark');
const Follow = require('./models/Follow');
const Notification = require('./models/Notification');

// Removes a post and everything attached to it.
async function deletePostData(postId) {
  await Promise.all([
    Comment.deleteMany({ post: postId }),
    Like.deleteMany({ post: postId }),
    Bookmark.deleteMany({ post: postId }),
    Notification.deleteMany({ post: postId }),
  ]);
  await Post.deleteOne({ _id: postId });
}

// Removes everything a user posted, liked, commented, saved or followed.
async function deleteUserData(userId) {
  const posts = await Post.find({ author: userId }).select('_id').lean();
  for (const p of posts) await deletePostData(p._id);

  const likes = await Like.find({ user: userId }).select('post').lean();
  await Promise.all(likes.map((l) => Post.updateOne({ _id: l.post }, { $inc: { likeCount: -1 } })));
  await Like.deleteMany({ user: userId });

  const comments = await Comment.find({ author: userId }).select('post').lean();
  await Promise.all(comments.map((c) => Post.updateOne({ _id: c.post }, { $inc: { commentCount: -1 } })));
  await Comment.deleteMany({ author: userId });

  await Promise.all([
    Bookmark.deleteMany({ user: userId }),
    Follow.deleteMany({ $or: [{ follower: userId }, { following: userId }] }),
    Notification.deleteMany({ $or: [{ user: userId }, { actor: userId }] }),
  ]);
}

module.exports = { deletePostData, deleteUserData };
