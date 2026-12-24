
// =========================
// パスワードの表示・非表示
// =========================

const toggleButtons = document.querySelectorAll(
    "[data-password-target]"
);

toggleButtons.forEach((button) => {

    const input = document.getElementById(
        button.dataset.passwordTarget
    );

    if (!input) return;

    button.addEventListener("click", () => {

        const visible = input.type === "password";

        input.type = visible ? "text" : "password";

        button.textContent = visible
            ? "非表示"
            : "表示";

        button.setAttribute(
            "aria-pressed",
            String(visible)
        );

        button.setAttribute(
            "aria-label",
            visible
                ? "パスワードを非表示"
                : "パスワードを表示"
        );

    });

});


// =========================
// 新規登録画面の入力チェック
// =========================

const registerForm = document.getElementById(
    "register-form"
);

// ログイン画面では登録用の処理を実行しない
if (registerForm) {

    const username = document.getElementById("username");

    const password = document.getElementById("password");

    const confirmPassword = document.getElementById(
        "confirm-password"
    );

    const registerButton = document.getElementById(
        "register-button"
    );

    const message = document.getElementById(
        "password-message"
    );


    // 条件を満たした項目を緑色にする
    function updateRule(id, valid) {

        document.getElementById(id)
            .classList.toggle("is-valid", valid);

    }


    // 入力内容を確認する
    function validateForm() {

        const value = password.value;
        const confirmation = confirmPassword.value;

        // 8文字以上
        const validLength = value.length >= 8;

        // 半角英字を含む
        const validLetter = /[A-Za-z]/.test(value);

        // 半角数字を含む
        const validNumber = /[0-9]/.test(value);

        // 半角英数字のみ
        const validFormat = /^[A-Za-z0-9]+$/.test(value);


        // 各条件の表示を更新
        updateRule("rule-length", validLength);
        updateRule("rule-letter", validLetter);
        updateRule("rule-number", validNumber);
        updateRule("rule-format", validFormat);


        // パスワードがすべての条件を満たしているか
        const validPassword =
            validLength &&
            validLetter &&
            validNumber &&
            validFormat;


        // 確認用パスワードとの一致
        const matched =
            value.length > 0 &&
            value === confirmation;


        // ブラウザのバリデーション
        password.setCustomValidity(
            validPassword || value.length === 0
                ? ""
                : "半角英字と数字を含む8文字以上で入力してください。"
        );

        confirmPassword.setCustomValidity(
            matched || confirmation.length === 0
                ? ""
                : "パスワードが一致していません。"
        );

        username.setCustomValidity(
            username.value.length > 0 &&
            username.value.trim().length === 0
                ? "ユーザー名を入力してください。"
                : ""
        );


        // 確認結果の表示
        message.classList.remove(
            "is-valid",
            "is-invalid"
        );

        if (confirmation.length === 0) {

            message.textContent = "";

        } else if (matched) {

            message.textContent =
                "✓ パスワードが一致しています。";

            message.classList.add("is-valid");

        } else {

            message.textContent =
                "パスワードが一致していません。";

            message.classList.add("is-invalid");

        }


        // 登録可能か判定
        const canRegister =
            username.value.trim().length > 0 &&
            validPassword &&
            matched &&
            registerForm.checkValidity();

        registerButton.disabled = !canRegister;

        return canRegister;

    }


    // 入力されるたびにチェック
    registerForm.addEventListener("input", validateForm);

    password.addEventListener("input", validateForm);

    confirmPassword.addEventListener(
        "input",
        validateForm
    );


    // 送信直前にもチェック
    registerForm.addEventListener("submit", (event) => {

        if (!validateForm()) {

            event.preventDefault();

            registerForm.reportValidity();

        }

    });


    // ブラウザの自動入力などにも対応
    registerForm.addEventListener("change", validateForm);

    window.addEventListener("pageshow", validateForm);


    // 初期状態
    validateForm();

}

const errors = new Map([
    ["schema", "ユーザー名の重複禁止設定が必要です。DB担当者に確認してください。"],
    ["taken", "このユーザー名は既に使われています。"],
    ["invalid", "ユーザー名またはパスワードが違います。"],
    ["name", "ユーザー名を1～50文字で入力してください。"],
    ["password", "半角英字と数字を含む8文字以上で、確認欄にも同じ値を入力してください。"],
    ["db", "DB処理に失敗しました。接続設定とテーブル定義を確認してください。"]
]);
const notice = document.querySelector("#auth-error");
const detail = errors.get(new URLSearchParams(location.search).get("error"));
if (notice && detail) {
    notice.textContent = detail;
    notice.hidden = false;
}