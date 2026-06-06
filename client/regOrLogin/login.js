const API = "http://127.0.0.1:8000";

function login() {
    const name = document.getElementById("name").value;
    const password = document.getElementById("password").value;
    const captcha = grecaptcha.getResponse();

    if (!captcha) {
        document.getElementById("msg").textContent = "Пройдите капчу";
        return;
    }

    fetch(API + "/login/", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ name, password, captcha })
    })
    .then(async res => {
        const data = await res.json();

        if (!res.ok) {
            document.getElementById("msg").textContent =
                data.detail === "User not found"
                ? "Пользователь не найден"
                : data.detail === "Captcha failed"
                ? "Ошибка капчи"
                : "Неверный пароль";
            grecaptcha.reset();
            return;
        }

        localStorage.setItem("user_id", data.user_id);
        localStorage.setItem("name", data.name);
        localStorage.setItem("avatar", data.avatar);
        localStorage.setItem("bio", data.bio);
        localStorage.setItem("links", data.links || "");

        window.location.href = "../homePage/home.html";
    })
    .catch(err => console.log(err));
}

function togglePassword() {
    const input = document.getElementById("password");
    input.type = input.type === "password" ? "text" : "password";
}
