const userArea = document.getElementById("user-area");

async function checkLoginStatus() {
    try {
        const response = await fetch("/api/me", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("ユーザー情報の取得に失敗しました");
        }

        const data = await response.json();

        if (data.user) {
            showUserMenu(data.user.username);
        } else {
            showLoginButton();
        }

    } catch (error) {
        console.error(error);
        showLoginButton();
    }
}

// 未ログイン時
function showLoginButton() {
    userArea.innerHTML = `
        <a class="login-link" href="/login">
            ログイン
        </a>
    `;
}

// ログイン時
function showUserMenu(username) {
    userArea.innerHTML = `
        <div class="user-menu">

            <button type="button"
                    class="user-button"
                    id="user-button"
                    aria-expanded="false"
                    aria-controls="user-dropdown">

                <span id="username"></span>
                <span class="menu-arrow"></span>

            </button>

            <div class="user-dropdown"
                 id="user-dropdown"
                 hidden>

                <form action="/logout" method="post">
                    <button type="submit" class="logout-button">
                        ログアウト
                    </button>
                </form>

            </div>

        </div>
    `;

    document.getElementById("username").textContent =
        username + " さん";

    const button = document.getElementById("user-button");
    const dropdown = document.getElementById("user-dropdown");

    button.addEventListener("click", () => {
        dropdown.hidden = !dropdown.hidden;

        button.setAttribute(
            "aria-expanded",
            String(!dropdown.hidden)
        );
    });
}

// メニューを閉じる
function closeMenu() {
    const dropdown = document.getElementById("user-dropdown");
    const button = document.getElementById("user-button");

    if (!dropdown || !button) return;

    dropdown.hidden = true;
    button.setAttribute("aria-expanded", "false");
}

// メニュー外をクリック
document.addEventListener("click", (event) => {
    if (!userArea.contains(event.target)) {
        closeMenu();
    }
});

// Escapeキー
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeMenu();
    }
});

window.addEventListener("pageshow", checkLoginStatus);