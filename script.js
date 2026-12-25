const API_BASE = "https://open.er-api.com/v6/latest";

const CURRENCIES = {
    USD: "US Dollar",
    EUR: "Euro",
    GBP: "British Pound",
    INR: "Indian Rupee",
    JPY: "Japanese Yen",
    AUD: "Australian Dollar",
    CAD: "Canadian Dollar",
    CHF: "Swiss Franc",
    CNY: "Chinese Yuan",
    SGD: "Singapore Dollar",
    HKD: "Hong Kong Dollar",
    NZD: "New Zealand Dollar",
    SEK: "Swedish Krona",
    NOK: "Norwegian Krone",
    DKK: "Danish Krone",
    KRW: "South Korean Won",
    BRL: "Brazilian Real",
    MXN: "Mexican Peso",
    ZAR: "South African Rand",
    RUB: "Russian Ruble",
    TRY: "Turkish Lira",
    AED: "UAE Dirham",
    SAR: "Saudi Riyal",
    THB: "Thai Baht",
    IDR: "Indonesian Rupiah",
    MYR: "Malaysian Ringgit",
    PHP: "Philippine Peso",
    VND: "Vietnamese Dong",
    PLN: "Polish Zloty",
    CZK: "Czech Koruna",
    HUF: "Hungarian Forint",
    ILS: "Israeli New Shekel",
    CLP: "Chilean Peso",
    COP: "Colombian Peso",
    PEN: "Peruvian Sol",
    ARS: "Argentine Peso",
    EGP: "Egyptian Pound",
    NGN: "Nigerian Naira",
    PKR: "Pakistani Rupee",
    BDT: "Bangladeshi Taka",
    LKR: "Sri Lankan Rupee",
    NPR: "Nepalese Rupee"
};

const form = document.getElementById("converter");
const amountInput = document.getElementById("amount");
const fromSelect = document.getElementById("from");
const toSelect = document.getElementById("to");
const swapButton = document.getElementById("swap");
const resultBox = document.getElementById("result");
const resultAmount = document.getElementById("result-amount");
const resultRate = document.getElementById("result-rate");
const resultUpdated = document.getElementById("result-updated");
const statusEl = document.getElementById("status");
const themeToggle = document.getElementById("theme-toggle");
const chips = Array.from(document.querySelectorAll(".chip"));

const ratesCache = new Map();
let requestId = 0;
let debounceTimer = null;

/* ---------- Theme ---------- */

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
}

function initTheme() {
    const saved = localStorage.getItem("cc-theme");
    if (saved === "dark" || saved === "light") {
        applyTheme(saved);
    } else {
        const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
        applyTheme(prefersDark ? "dark" : "light");
    }
}

themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("cc-theme", next);
});

/* ---------- Currency selects ---------- */

function populateSelect(select) {
    const fragment = document.createDocumentFragment();
    Object.entries(CURRENCIES).forEach(([code, name]) => {
        const option = document.createElement("option");
        option.value = code;
        option.textContent = `${code} — ${name}`;
        fragment.appendChild(option);
    });
    select.appendChild(fragment);
}

/* ---------- Formatting ---------- */

function formatMoney(value, code) {
    try {
        return new Intl.NumberFormat(undefined, {
            style: "currency",
            currency: code,
            maximumFractionDigits: 2
        }).format(value);
    } catch (error) {
        return `${value.toFixed(2)} ${code}`;
    }
}

function formatRate(rate) {
    return new Intl.NumberFormat(undefined, {
        maximumFractionDigits: rate >= 1 ? 4 : 6
    }).format(rate);
}

/* ---------- Rates ---------- */

async function getRates(base) {
    if (ratesCache.has(base)) {
        return ratesCache.get(base);
    }

    const response = await fetch(`${API_BASE}/${encodeURIComponent(base)}`);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data.result !== "success" || !data.rates) {
        throw new Error("Invalid response from exchange rate API");
    }

    const entry = {
        rates: data.rates,
        updatedAt: data.time_last_update_utc || ""
    };
    ratesCache.set(base, entry);
    return entry;
}

/* ---------- UI state ---------- */

function clearStatus() {
    statusEl.hidden = true;
    statusEl.textContent = "";
}

function showStatus(message) {
    statusEl.textContent = message;
    statusEl.hidden = false;
}

function setLoading(isLoading) {
    resultBox.classList.toggle("loading", isLoading);
}

function showEmpty() {
    resultAmount.textContent = "—";
    resultRate.textContent = "";
    resultUpdated.textContent = "";
}

/* ---------- Conversion ---------- */

async function convert() {
    const amount = Number.parseFloat(amountInput.value);
    const from = fromSelect.value;
    const to = toSelect.value;

    clearStatus();
    chips.forEach(chip => {
        chip.classList.toggle("active", Number.parseFloat(chip.dataset.amount) === amount);
    });

    if (!Number.isFinite(amount) || amount < 0) {
        showEmpty();
        return;
    }

    const id = ++requestId;

    if (from === to) {
        showEmpty();
        resultAmount.textContent = formatMoney(amount, to);
        resultRate.textContent = `1 ${from} = 1 ${to}`;
        resultUpdated.textContent = "Select a different currency to convert";
        return;
    }

    setLoading(true);

    try {
        const { rates, updatedAt } = await getRates(from);
        if (id !== requestId) {
            return;
        }

        const rate = rates[to];
        if (typeof rate !== "number") {
            throw new Error(`No exchange rate available for ${to}`);
        }

        const converted = amount * rate;

        resultAmount.textContent = formatMoney(converted, to);
        resultRate.textContent = `1 ${from} = ${formatRate(rate)} ${to}`;
        resultUpdated.textContent = updatedAt ? `Rates updated ${updatedAt}` : "Live exchange rates";
    } catch (error) {
        if (id !== requestId) {
            return;
        }
        showEmpty();
        showStatus("Couldn't fetch live exchange rates. Check your connection and try again.");
    } finally {
        if (id === requestId) {
            setLoading(false);
        }
    }
}

function scheduleConvert() {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(convert, 250);
}

/* ---------- Events ---------- */

form.addEventListener("submit", event => {
    event.preventDefault();
    convert();
});

amountInput.addEventListener("input", () => {
    chips.forEach(chip => {
        chip.classList.toggle("active", Number.parseFloat(chip.dataset.amount) === Number.parseFloat(amountInput.value));
    });
    scheduleConvert();
});

fromSelect.addEventListener("change", convert);
toSelect.addEventListener("change", convert);

swapButton.addEventListener("click", () => {
    const previousFrom = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = previousFrom;
    convert();
});

chips.forEach(chip => {
    chip.addEventListener("click", () => {
        amountInput.value = chip.dataset.amount;
        chips.forEach(item => item.classList.toggle("active", item === chip));
        convert();
    });
});

/* ---------- Init ---------- */

populateSelect(fromSelect);
populateSelect(toSelect);
fromSelect.value = "USD";
toSelect.value = "INR";
initTheme();
convert();
