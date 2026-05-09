"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisService = exports.RedisService = void 0;
const redis_1 = require("redis");
const config_1 = require("../../config/config");
const enums_1 = require("../enums");
class RedisService {
    client;
    constructor() {
        this.client = (0, redis_1.createClient)({ url: config_1.REDIS_URI });
        this.handelEvents();
    }
    handelEvents() {
        this.client.on("error", (error) => { console.log(`REDIS Error ...${error}`); });
        this.client.on("ready", () => { console.log(`REDIS IS READY ...🌸`); });
    }
    async connect() {
        await this.client.connect();
        console.log(`REDIS IS CONNECTED 😍`);
    }
    baseRevokeTokenKey = (userId) => {
        return `RevokeToken::${userId.toString()}`;
    };
    revokeTokenKey = ({ userId, jti }) => {
        return `${this.baseRevokeTokenKey(userId)}::${jti}`;
    };
    otpKey = ({ email, subject = enums_1.EmailEnum.CONFIRM_EMAIL }) => {
        return `OTP::User::${email}::${subject}`;
    };
    otpMaxRequestKey = ({ email, subject = enums_1.EmailEnum.CONFIRM_EMAIL }) => {
        return `${this.otpKey({ email, subject })}::Request`;
    };
    otpBlockKey = ({ email, subject = enums_1.EmailEnum.CONFIRM_EMAIL }) => {
        return `${this.otpKey({ email, subject })}::Block::Request`;
    };
    set = async ({ key, value, ttl }) => {
        try {
            let data = typeof value === 'string' ? value : JSON.stringify(value);
            return ttl ? await this.client.set(key, data, { EX: ttl }) : await this.client.set(key, data);
        }
        catch (error) {
            console.log(`Fail in redis set operation ${error}`);
            return null;
        }
    };
    update = async ({ key, value, ttl }) => {
        try {
            if (!await this.client.exists(key))
                return 0;
            return await this.set({ key, value, ttl });
        }
        catch (error) {
            console.log(`Fail in redis update operation ${error}`);
            return 0;
        }
    };
    increment = async (key) => {
        try {
            if (!await this.client.exists(key))
                return 0;
            return await this.client.incr(key);
        }
        catch (error) {
            console.log(`Fail in redis update operation ${error}`);
            return -2;
        }
    };
    get = async (key) => {
        try {
            try {
                return JSON.parse(await this.client.get(key));
            }
            catch (error) {
                return await this.client.get(key);
            }
        }
        catch (error) {
            console.log(`Fail in redis get operation ${error}`);
            return;
        }
    };
    ttl = async (key) => {
        try {
            return await this.client.ttl(key);
        }
        catch (error) {
            console.log(`Fail in redis ttl operation ${error}`);
            return -2;
        }
    };
    exists = async (key) => {
        try {
            return await this.client.exists(key);
        }
        catch (error) {
            console.log(`Fail in redis exists operation ${error}`);
            return -2;
        }
    };
    expire = async ({ key, ttl }) => {
        try {
            return await this.client.expire(key, ttl);
        }
        catch (error) {
            console.log(`Fail in redis add-expire operation ${error}`);
            return 0;
        }
    };
    mGet = async (keys) => {
        try {
            if (!keys.length)
                return 0;
            return await this.client.mGet(keys);
        }
        catch (error) {
            console.log(`Fail in redis mGet operation ${error}`);
            return [];
        }
    };
    keys = async (prefix) => {
        try {
            return await this.client.keys(`${prefix}*`);
        }
        catch (error) {
            console.log(`Fail in redis keys operation ${error}`);
            return [];
        }
    };
    deleteKey = async (key) => {
        try {
            if (!key.length)
                return 0;
            return await this.client.del(key);
        }
        catch (error) {
            console.error(`Fail In Redis DELETE error: ${error}`);
            return 0;
        }
    };
    FCM_key(userId) {
        return `user:FCM:${userId}`;
    }
    async addFCM(userId, FCMToken) {
        return await this.client.sAdd(this.FCM_key(userId), FCMToken);
    }
    async removeFCM(userId, FCMToken) {
        return await this.client.sRem(this.FCM_key(userId), FCMToken);
    }
    async getFCMs(userId) {
        return await this.client.sMembers(this.FCM_key(userId));
    }
    async hasFCMs(userId) {
        return await this.client.sCard(this.FCM_key(userId));
    }
    async removeFCMUser(userId) {
        return await this.client.del(this.FCM_key(userId));
    }
}
exports.RedisService = RedisService;
exports.redisService = new RedisService();
