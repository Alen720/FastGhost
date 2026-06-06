const API = "http://127.0.0.1:8000";
const myId = localStorage.getItem("user_id");

const params = new URLSearchParams(window.location.search);
const userId = params.get("id");

let activePostId = null;

if (!userId) {
    window.location.href = "../index.html";
}

async function loadUser() {
    const res = await fetch(API + `/users/${userId}/`);

    if (!res.ok) {
        window.location.href = "../index.html";
        return;
    }

    const user = await res.json();

    document.getElementById("profileName").textContent = user.name;
    document.getElementById("profileId").textContent = user.id;
    document.getElementById("profileBio").textContent = user.bio || "No bio yet";

    if (user.avatar) {
        document.getElementById("avatarImg").src =
            `http://127.0.0.1:8000/static/avatars/${user.avatar}`;
    }

    renderLinks(user.links);

    if (String(userId) === String(myId)) {
        document.getElementById("followBtn").style.display = "none";
    } else {
        await loadFollowStatus();
    }

    const container = document.getElementById("userPosts");
    container.innerHTML = "";

    const posts = user.posts || [];

    if (posts.length === 0) {
        container.innerHTML = `<p style="opacity:0.5">No posts yet</p>`;
        return;
    }

    posts.forEach(post => {
        const div = document.createElement("div");
        div.className = "post";

        let media = "";
        if (post.image) {
            const ext = post.image.split('.').pop().toLowerCase();
            const isVideo = ['mp4', 'webm', 'mov', 'avi'].includes(ext);
            const url = `http://127.0.0.1:8000/static/posts/${post.image}`;

            if (isVideo) {
                media = `<video class="post-image" controls>
                            <source src="${url}" type="video/${ext}">
                         </video>`;
            } else {
                media = `<img class="post-image" src="${url}">`;
            }
        }

        div.innerHTML = `
            <div class="post-title">${post.title}</div>
            <div class="post-body">${post.body}</div>
            ${media}
            <div class="post-footer">
                <button type="button" class="like-btn" data-like="${post.id}" onclick="likePost(${post.id})">
                    Likes ${post.likes_count || 0}
                </button>
                <button type="button" class="comment-btn" onclick="openCommentsModal(${post.id})">
                    Comments
                </button>
            </div>
        `;

        container.appendChild(div);
    });
}


// LIKES
async function likePost(postId) {
    await fetch(API + `/posts/${postId}/like/`, {
        method: "POST",
        headers: { "user-id": myId }
    });

    const res = await fetch(API + `/posts/`);
    const posts = await res.json();
    const post = posts.find(p => p.id === postId);

    if (!post) return;

    const btn = document.querySelector(`[data-like="${postId}"]`);
    if (btn) btn.textContent = `Likes ${post.likes_count}`;
}


// COMMENTS
async function openCommentsModal(postId) {
    activePostId = postId;
    document.getElementById("commentsModal").classList.remove("hidden");
    document.getElementById("commentInput").value = "";
    await loadComments(postId);
}

function closeCommentsModal() {
    document.getElementById("commentsModal").classList.add("hidden");
    activePostId = null;
}

async function loadComments(postId) {
    const res = await fetch(API + `/posts/${postId}/comments/`);
    const comments = await res.json();

    const list = document.getElementById("commentsList");
    list.innerHTML = "";

    if (comments.length === 0) {
        list.innerHTML = `<p class="no-comments">No comments yet. Be the first!</p>`;
        return;
    }

    comments.forEach(c => {
        const div = document.createElement("div");
        div.className = "comment-item";
        div.innerHTML = `
            <span class="comment-author">${c.author_name}</span>
            <span class="comment-body">${c.body}</span>
        `;
        list.appendChild(div);
    });
}

async function submitComment() {
    const body = document.getElementById("commentInput").value.trim();
    if (!body) return;

    await fetch(API + `/posts/${activePostId}/comments/`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "user-id": myId
        },
        body: JSON.stringify({ body })
    });

    document.getElementById("commentInput").value = "";
    await loadComments(activePostId);
}


// FOLLOW
async function loadFollowStatus() {
    const res = await fetch(API + `/users/${userId}/follow-status/`, {
        headers: { "user-id": myId }
    });

    const data = await res.json();

    const btn = document.getElementById("followBtn");
    btn.textContent = data.is_following ? "Unfollow" : "Follow";
    btn.style.background = data.is_following
        ? "#ff4d6d"
        : "linear-gradient(90deg, #6a5af9, #b07bff)";

    document.getElementById("followersCount").textContent =
        `${data.followers_count} followers`;
}

async function toggleFollow() {
    await fetch(API + `/users/${userId}/follow/`, {
        method: "POST",
        headers: { "user-id": myId }
    });

    await loadFollowStatus();
}


// LINKS
function renderLinks(linksStr) {
    const container = document.getElementById("profileLinks");
    container.innerHTML = "";

    if (!linksStr) return;

    const arr = linksStr.split(",").map(l => l.trim()).filter(l => l);

    arr.forEach(link => {
        const a = document.createElement("a");
        const fullLink = link.startsWith("http") ? link : "https://" + link;
        a.href = fullLink;
        a.target = "_blank";
        a.className = "profile-link";

        try {
            const url = new URL(fullLink);
            a.textContent = url.hostname.replace("www.", "");
        } catch {
            a.textContent = link;
        }

        container.appendChild(a);
    });
}

// HAMBURGER MENU
function toggleMenu() {
    document.getElementById("mainNav").classList.toggle("open");
}

// LOGOUT
function logout() {
    localStorage.clear();
    window.location.href = "../index.html";
}

loadUser();