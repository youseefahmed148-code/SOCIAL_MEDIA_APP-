"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateDecryption = exports.generateEncrption = void 0;
const node_crypto_1 = __importDefault(require("node:crypto"));
const config_1 = require("../../../config/config");
const exceptions_1 = require("../../exceptions");
const IV_LENGTH = 16;
const ENCRYPTION_SECRET_KEY = Buffer.from(config_1.ENC_BYTE);
const generateEncrption = async (plaintext) => {
    const iv = node_crypto_1.default.randomBytes(IV_LENGTH);
    const cipherIvVector = node_crypto_1.default.createCipheriv('aes-256-cbc', ENCRYPTION_SECRET_KEY, iv);
    let cipherText = cipherIvVector.update(plaintext, 'utf-8', 'hex');
    cipherText += cipherIvVector.final('hex');
    return `${iv.toString('hex')}:${cipherText}`;
};
exports.generateEncrption = generateEncrption;
const generateDecryption = async (cipherText) => {
    const [iv, encryptText] = cipherText.split(":") || [];
    if (!iv || !encryptText) {
        throw new exceptions_1.BadRequestException("Invalid encryption parts");
    }
    const binaryLikeIv = Buffer.from(iv, 'hex');
    const deCipherTvVector = node_crypto_1.default.createDecipheriv('aes-256-cbc', ENCRYPTION_SECRET_KEY, binaryLikeIv);
    let plaintext = deCipherTvVector.update(encryptText, 'hex', 'utf-8');
    plaintext += deCipherTvVector.final('utf-8');
    return plaintext;
};
exports.generateDecryption = generateDecryption;
