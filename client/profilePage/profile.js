const API = "http://127.0.0.1:8000";

const userId = localStorage.getItem("user_id");

if (!userId) {
    window.location.href = "../index.html";
}

const name = localStorage.getItem("name");
const avatar = localStorage.getItem("avatar");
const bio = localStorage.getItem("bio");
const links = localStorage.getItem("links");

// PROFILE INFO
document.getElementById("profileName").textContent = name;
document.getElementById("profileId").textContent = userId;
document.getElementById("profileBio").textContent = bio || "No bio yet";

// ССЫЛКИ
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

renderLinks(links);

// AVATAR
const avatarImg = document.getElementById("avatarImg");
const previewAvatar = document.getElementById("previewAvatar");

if (avatar) {
    const avatarUrl = `http://127.0.0.1:8000/static/avatars/${avatar}`;
    avatarImg.src = avatarUrl;
    previewAvatar.src = avatarUrl;
}

// POSTS
async function loadUserPosts() {
    const res = await fetch(API + "/posts/");
    const posts = await res.json();

    const container = document.getElementById("userPosts");
    container.innerHTML = "";

    const myPosts = posts.filter(post => post.author_id == userId);

    myPosts.forEach(post => {
        const div = document.createElement("div");
        div.className = "post";
        div.innerHTML = `
            <div class="post-title">${post.title}</div>
            <div>${post.body}</div>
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
        `;
        container.appendChild(div);
    });
}

// MODAL
function openEditModal() {
    // подставляем текущие значения в поля
    document.getElementById("newName").value = localStorage.getItem("name") || "";
    document.getElementById("bio").value = localStorage.getItem("bio") || "";
    document.getElementById("linksInput").value = localStorage.getItem("links") || "";

    document.getElementById("editModal").classList.remove("hidden");
}

function closeEditModal() {
    document.getElementById("editModal").classList.add("hidden");
}

// PREVIEW IMAGE
document.getElementById("avatarInput").addEventListener("change", function(event) {
    const file = event.target.files[0];
    if (!file) return;
    previewAvatar.src = URL.createObjectURL(file);
});

// SAVE PROFILE
async function saveProfile() {

    const newName = document.getElementById("newName").value;
    const bio = document.getElementById("bio").value;
    const linksVal = document.getElementById("linksInput").value;

    const profileRes = await fetch(API + "/profile/", {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            "user-id": userId
        },
        body: JSON.stringify({
            name: newName || localStorage.getItem("name"),
            bio: bio || localStorage.getItem("bio"),
            links: linksVal
        })
    });

    const profileData = await profileRes.json();

    // SAVE AVATAR
    const file = document.getElementById("avatarInput").files[0];

    if (file) {
        const formData = new FormData();
        formData.append("file", file);

        const avatarRes = await fetch(API + "/upload-avatar/", {
            method: "POST",
            headers: { "user-id": userId },
            body: formData
        });

        const avatarData = await avatarRes.json();
        localStorage.setItem("avatar", avatarData.avatar);
    }

    // LOCAL STORAGE
    localStorage.setItem("name", profileData.name);
    localStorage.setItem("bio", profileData.bio);
    localStorage.setItem("links", profileData.links || "");

    location.reload();
}

async function loadFollowers() {
    const res = await fetch(API + `/users/${userId}/follow-status/`, {
        headers: { "user-id": userId }
    });

    const data = await res.json();
    document.getElementById("followersCount").textContent = `${data.followers_count} followers`;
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

loadFollowers();

loadUserPosts();