'use strict';

const fs = require('fs');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');

function readToken() {
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_TOKEN.trim()) {
        return process.env.TELEGRAM_BOT_TOKEN.trim();
    }

    const envFile = path.join(__dirname, '.env');
    if (!fs.existsSync(envFile)) {
        return '';
    }

    const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) {
            continue;
        }
        const eq = trimmed.indexOf('=');
        if (eq === -1) {
            continue;
        }
        if (trimmed.slice(0, eq).trim() !== 'TELEGRAM_BOT_TOKEN') {
            continue;
        }
        let value = trimmed.slice(eq + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        return value.trim();
    }
    return '';
}

function safeError(error) {
    const raw = (error && error.message) || String(error);
    return raw.replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot<hidden>');
}

const token = readToken();
if (!token) {
    console.error('Нет токена. Положите TELEGRAM_BOT_TOKEN в .env или в переменную окружения.');
    process.exit(1);
}

const imagesDir = path.join(__dirname, 'images');
let imageCursor = 0;

function imageFiles() {
    if (!fs.existsSync(imagesDir)) {
        return [];
    }
    return fs.readdirSync(imagesDir)
        .filter(function (name) {
            return /\.(jpe?g|png|gif|webp)$/i.test(name);
        })
        .sort(function (a, b) {
            return a.localeCompare(b, 'en');
        });
}

function nextImagePath() {
    const files = imageFiles();
    if (!files.length) {
        return '';
    }
    const name = files[imageCursor % files.length];
    imageCursor += 1;
    return path.join(imagesDir, name);
}

function commandOf(text) {
    const first = text.trim().split(/\s+/)[0].toLowerCase();
    const at = first.indexOf('@');
    return at === -1 ? first : first.slice(0, at);
}

const bot = new TelegramBot(token, { polling: true });

bot.on('message', function (msg) {
    if (!msg.text) {
        return;
    }

    const messageText = msg.text.toLowerCase();
    const chatId = msg.chat.id;
    const command = commandOf(messageText);

    if (command === 'cski' || command === '/cski') {
        const photo = nextImagePath();
        if (!photo) {
            bot.sendMessage(chatId, 'В папке images нет картинок');
            return;
        }
        bot.sendPhoto(chatId, photo).catch(function (error) {
            console.error('Не удалось отправить картинку:', safeError(error));
        });
        return;
    }

    if (messageText === 'привет' || messageText.startsWith('/start')) {
        bot.sendMessage(chatId, 'Привет я бот');
    }
});

bot.on('polling_error', function (error) {
    console.error('Ошибка опроса Telegram:', safeError(error));
});

console.log('cskiBot слушает сообщения');
