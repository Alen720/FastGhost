const API = "http://127.0.0.1:8000";

function register() {
    const name = document.getElementById("name").value;
    const password = document.getElementById("password").value;
    // Получаем токен капчи
    const captcha = grecaptcha.getResponse();

    // Проверяем, пройдена ли она
    if (!captcha) {
        const msgEl = document.getElementById("msg");
        if (msgEl) msgEl.textContent = "Пройдите капчу";
        return;
    }

    // Отправляем данные вместе с капчей на бэкенд
    fetch(API + "/users/", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ name, password, captcha })
    })
    .then(async res => {
        const data = await res.json();

        // Обрабатываем ошибки от бэкенда (например, если капча не валидна)
        if (!res.ok) {
            const msgEl = document.getElementById("msg");
            if (msgEl) {
                msgEl.textContent = data.detail === "Captcha failed" 
                    ? "Ошибка капчи" 
                    : "Ошибка регистрации (возможно, имя занято)";
            }
            // Сбрасываем капчу при ошибке, чтобы пользователю не нужно было перезагружать страницу
            grecaptcha.reset();
            return;
        }

        // Сохраняем данные пользователя
        localStorage.setItem("user_id", data.id);
        localStorage.setItem("name", data.name);
        localStorage.setItem("avatar", data.avatar);
        localStorage.setItem("bio", data.bio);

        window.location.href = "../homePage/home.html";
    })
    .catch(err => {
        console.error("Ошибка запроса:", err);
        const msgEl = document.getElementById("msg");
        if (msgEl) msgEl.textContent = "Ошибка сети или сервера";
    });
}

function togglePassword() {
    const input = document.getElementById("password");
    input.type = input.type === "password" ? "text" : "password";
}