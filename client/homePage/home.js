const API = "http://127.0.0.1:8000";

let activePostId = null;


// LOAD POSTS
async function loadPosts() {
    const scrollY = window.scrollY;
    const res = await fetch(API + "/posts/");
    const posts = await res.json();

    const feed = document.getElementById("feed");
    feed.innerHTML = "";

    posts.reverse().forEach(post => {

        const div = document.createElement("div");
        div.className = "post";

        div.innerHTML = `
            <div class="post-header">
                <span class="post-author" onclick="window.location.href='../userPage/user.html?id=${post.author_id}'" style="cursor:pointer">
                    ${post.author_name}
                </span>
                <span class="post-title">${post.title}</span>
            </div>
            
            <div class="post-body">${post.body}</div>
            
            ${
                post.image
                ? (() => {
                    const ext = post.image.split('.').pop().toLowerCase();
                    const isVideo = ['mp4', 'webm', 'mov', 'avi'].includes(ext);
                    const url = `http://127.0.0.1:8000/static/posts/${post.image}`;

                    if (isVideo) {
                        return `<video class="post-image" controls>
                                    <source src="${url}" type="video/${ext}">
                                </video>`;
                    } else {
                        return `<img class="post-image" src="${url}">`;
                    }
                })()
                : ""
            }
            <div class="post-footer">
                <button class="like-btn" data-like="${post.id}" onclick="likePost(${post.id})">
                    Likes ${post.likes_count || 0}
                </button>
                <button class="comment-btn" onclick="openCommentsModal(${post.id})">
                    Comments
                </button>
            </div>
        `;

        feed.appendChild(div);
    });

    setTimeout(() => window.scrollTo({ top: scrollY }), 0);
}


// CREATE POST
function createPost() {

    const title = document.getElementById("title").value;
    const body = document.getElementById("body").value;
    const image = document.getElementById("postImage").files[0];
    const user_id = localStorage.getItem("user_id");

    const formData = new FormData();
    formData.append("title", title);
    formData.append("body", body);

    if (image) formData.append("image", image);

    fetch(API + "/posts/", {
        method: "POST",
        headers: { "user-id": user_id },
        body: formData
    })
    .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error("Post error");
        return data;
    })
    .then(() => {
        document.getElementById("title").value = "";
        document.getElementById("body").value = "";
        document.getElementById("postImage").value = "";
        closePostModal();
        loadPosts();
    })
    .catch(err => console.log(err));
}


// LIKE
async function likePost(postId) {
    const user_id = localStorage.getItem("user_id");

    await fetch(API + `/posts/${postId}/like/`, {
        method: "POST",
        headers: { "user-id": user_id }
    });

    // получаем свежий счётчик
    const res = await fetch(API + `/posts/`);
    const posts = await res.json();
    const post = posts.find(p => p.id === postId);

    if (!post) return;

    // находим кнопку по data-атрибуту и меняем только текст
    const btn = document.querySelector(`[data-like="${postId}"]`);
    if (btn) btn.textContent = `Likes ${post.likes_count}`;
}


// COMMENTS MODAL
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

    const user_id = localStorage.getItem("user_id");

    await fetch(API + `/posts/${activePostId}/comments/`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "user-id": user_id
        },
        body: JSON.stringify({ body })
    });

    document.getElementById("commentInput").value = "";
    await loadComments(activePostId);
}


// POST MODAL
function openPostModal() {
    document.getElementById("postModal").classList.remove("hidden");
}

function closePostModal() {
    document.getElementById("postModal").classList.add("hidden");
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

loadPosts();