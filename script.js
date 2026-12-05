const status = document.getElementById("status");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

document.getElementById("container").appendChild(canvas);
canvas.hidden = false;

const img = new Image();

const characters = "01ABCDEFGHIJKLMNOPQRSTUVWXYZ";

img.onload = () => {

    const cols = 280;
    const cellW = 6;
    const cellH = 10;

    const rows = Math.max(1, Math.round(
        (img.height / img.width) * cols * cellW / cellH
    ));

    const source = document.createElement("canvas");
    source.width = cols;
    source.height = rows;

    const sctx = source.getContext("2d");

    sctx.drawImage(img, 0, 0, cols, rows);

    const pixels = sctx.getImageData(
        0, 0, cols, rows
    ).data;

    canvas.width = cols * cellW;
    canvas.height = rows * cellH;

    const cells = [];

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {

            const i = (y * cols + x) * 4;

            const brightness =
                pixels[i] * 0.299 +
                pixels[i + 1] * 0.587 +
                pixels[i + 2] * 0.114;

            cells.push({
                x: x * cellW,
                y: y * cellH,
                brightness: brightness,
                char: characters[
                    Math.floor(Math.random() * characters.length)
                ]
            });
        }
    }

    let start = null;

    function render(time) {

        if (start === null) start = time;

        const progress = Math.min(
            (time - start) / 8000, 1
        );

        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save();
ctx.globalAlpha = 0.55;
ctx.filter = "grayscale(100%) contrast(115%) brightness(110%)";

ctx.drawImage(
    img, 0, 0,
    canvas.width, canvas.height
);

ctx.restore();

        ctx.font = "10px monospace";
        ctx.textBaseline = "top";

        const limit = Math.floor(cells.length * progress);

        for (let i = 0; i < cells.length; i++) {

            const c = cells[i];

            if (c.brightness < 12) continue;

            const b = Math.min(255,
    Math.round(c.brightness * 1.4)
);

            ctx.fillStyle = `rgb(${b},${b},${b})`;

            const letter = i < limit
                ? c.char
                : characters[
                    Math.floor(Math.random() * characters.length)
                ];

            ctx.globalAlpha = 0.65;
ctx.fillText(letter, c.x, c.y);
ctx.globalAlpha = 1;
        }

        if (progress < 1) {
            requestAnimationFrame(render);
        } else {
            status.style.display = "none";
        }
    }

    status.textContent = "Rendering portrait...";
    requestAnimationFrame(render);
};

img.onerror = () => {
    status.textContent = "Photo not found";
};

const unlockButton = document.getElementById("unlockButton");
const passwordInput = document.getElementById("secretPassword");
const lockMessage = document.getElementById("lockMessage");

async function unlockPhoto() {

    const password = passwordInput.value;

    if (!password) {
        lockMessage.textContent = "Enter password";
        return;
    }

    unlockButton.disabled = true;
    lockMessage.textContent = "Decrypting...";

    try {
        const response = await fetch("./encrypted.json");

        if (!response.ok) {
            throw new Error("Encrypted file not found");
        }

        const encrypted = await response.json();

        const keyMaterial = await crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(password),
            "PBKDF2",
            false,
            ["deriveKey"]
        );

        const key = await crypto.subtle.deriveKey(
            {
                name: "PBKDF2",
                salt: new Uint8Array(encrypted.salt),
                iterations: encrypted.iterations,
                hash: "SHA-256"
            },
            keyMaterial,
            {
                name: "AES-GCM",
                length: 256
            },
            false,
            ["decrypt"]
        );

        const decrypted = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: new Uint8Array(encrypted.iv)
            },
            key,
            new Uint8Array(encrypted.data)
        );

        const blob = new Blob(
            [decrypted],
            { type: "image/jpeg" }
        );

        const imageURL = URL.createObjectURL(blob);

        img.addEventListener("load", () => {
            URL.revokeObjectURL(imageURL);
            document.getElementById("lockScreen").style.display = "none";
        }, { once: true });

        passwordInput.value = "";
        img.src = imageURL;

    } catch (error) {
        lockMessage.textContent =
            "Access denied or encrypted file unavailable.";
    } finally {
        unlockButton.disabled = false;
    }
}

unlockButton.addEventListener("click", unlockPhoto);

passwordInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !unlockButton.disabled) {
        unlockPhoto();
    }
});